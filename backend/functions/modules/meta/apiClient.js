const axios = require('axios');
const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');
const { getMetaToken } = require('./tokenManager');
const { trackMetaSuccess, trackMetaError } = require('./trackers');

const BASE_URL = 'https://graph.facebook.com/v21.0';
const MAX_RETRIES = 3;
const RATE_LIMIT_DELAY = 1000; // 1 second between calls

/**
 * Normalize ad account ID (always ensure act_ prefix)
 */
function normalizeAdAccountId(id) {
    if (!id) return id;
    const cleanId = String(id).replace(/^act_/, '');
    return `act_${cleanId}`;
}

// trackers are now imported from ./trackers.js

/**
 * Meta API Client with rate limiting, retries, and observability
 */
class MetaAPIClient {
    constructor(userId) {
        this.userId = userId;
        this.lastCallTime = 0;
    }

    /**
     * Make API call with automatic retries and error handling
     * @param {string} endpoint - API endpoint (e.g., '/me/adaccounts')
     * @param {object} params - Query parameters
     * @returns {Promise<object>} API response data
     */
    async call(endpoint, params = {}) {
        const token = await getMetaToken(this.userId);

        // Rate limiting - ensure minimum delay between calls
        const now = Date.now();
        const timeSinceLastCall = now - this.lastCallTime;
        if (timeSinceLastCall < RATE_LIMIT_DELAY) {
            await new Promise(r => setTimeout(r, RATE_LIMIT_DELAY - timeSinceLastCall));
        }

        let lastError;
        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                const startTime = Date.now();

                // 🌐 DEBUG: Log exact outgoing Meta API call
                logger.info('🌐 META_API_OUTGOING', {
                    endpoint: `${BASE_URL}${endpoint}`,
                    method: 'GET',
                    timestamp: new Date().toISOString(),
                    hasAccessToken: !!token.accessToken
                });

                const response = await axios.get(`${BASE_URL}${endpoint}`, {
                    params: {
                        ...params,
                        access_token: token.accessToken
                    },
                    timeout: 30000
                });

                const duration = Date.now() - startTime;
                this.lastCallTime = Date.now();

                // Structured logging for Cloud Logging
                logger.info('Meta API call succeeded', {
                    userId: this.userId,
                    endpoint,
                    statusCode: response.status,
                    duration,
                    attempt,
                    timestamp: new Date().toISOString()
                });

                // Update aggregate counter
                await trackMetaSuccess(this.userId, 1, response.headers);

                return response.data;

            } catch (error) {
                lastError = error;
                const statusCode = error.response?.status;
                const errorMessage = error.response?.data?.error?.message || error.message;

                logger.warn('Meta API call failed', {
                    userId: this.userId,
                    endpoint,
                    statusCode,
                    errorMessage,
                    attempt,
                    timestamp: new Date().toISOString()
                });

                // Handle rate limiting (429)
                if (statusCode === 429) {
                    const retryAfter = parseInt(error.response.headers['retry-after'] || '60');
                    const backoff = Math.min(retryAfter * 1000, 300000); // Max 5 min
                    logger.info(`Rate limited, waiting ${backoff}ms`, { userId: this.userId });
                    await new Promise(r => setTimeout(r, backoff));
                    continue;
                }

                // Handle auth errors (401, 403)
                if (statusCode === 401 || statusCode === 403) {
                    await this.markTokenInvalid(errorMessage);
                    throw new Error('Token invalid - user needs to reconnect Meta account');
                }

                // Handle permissions errors
                if (statusCode === 400 && errorMessage?.includes('permission')) {
                    await this.markTokenInvalid('Missing required permissions');
                    throw new Error('Insufficient permissions - user needs to reconnect with proper scopes');
                }

                // Exponential backoff for other errors
                if (attempt < MAX_RETRIES) {
                    const backoff = Math.min(1000 * Math.pow(2, attempt), 10000);
                    logger.info(`Retrying after ${backoff}ms`, { userId: this.userId, attempt });
                    await new Promise(r => setTimeout(r, backoff));
                }
            }
        }

        // All retries failed
        await trackMetaError(this.userId);
        throw lastError;
    }

    /**
     * Mark token as invalid in Firestore
     */
    async markTokenInvalid(reason = 'Token expired or invalid') {
        const db = admin.firestore();
        await db.collection('users').doc(this.userId).update({
            metaTokenValid: false,
            metaLastError: reason
        });
    }
}

/**
 * Fetch user's ad accounts
 * @param {string} userId - User ID
 * @returns {Promise<Array>} Ad accounts
 */
async function fetchAdAccounts(userId) {
    const client = new MetaAPIClient(userId);
    const response = await client.call('/me/adaccounts', {
        fields: 'id,name,currency,account_id,account_status'
    });
    return response.data || [];
}

/**
 * Fetch insights for an ad account
 * @param {string} userId - User ID
 * @param {string} adAccountId - Ad account ID (e.g., 'act_123456')
 * @param {object} dateRange - Date range {since, until}
 * @param {object} options - Additional options
 * @returns {Promise<Array>} Insights data
 */
async function fetchInsights(userId, adAccountId, dateRange, options = {}) {
    const client = new MetaAPIClient(userId);
    const normalizedAccountId = normalizeAdAccountId(adAccountId);

    const params = {
        time_range: JSON.stringify(dateRange),
        fields: options.fields || 'spend,impressions,clicks,ctr,cpc,actions,action_values',
        level: options.level || 'campaign',
        limit: options.limit || 500
    };

    if (options.breakdowns) {
        params.breakdowns = options.breakdowns;
    }

    const response = await client.call(`/${normalizedAccountId}/insights`, params);
    return response.data || [];
}

async function fetchCampaigns(userId, adAccountId) {
    const client = new MetaAPIClient(userId);
    const normalizedAccountId = normalizeAdAccountId(adAccountId);
    // Use /insights edge to satisfy App Review requirements while getting campaign identity
    const dateRange = {
        since: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        until: new Date().toISOString().split('T')[0]
    };

    const response = await client.call(`/${normalizedAccountId}/insights`, {
        time_range: JSON.stringify(dateRange),
        fields: 'campaign_id,campaign_name,objective,impressions,spend',
        level: 'campaign',
        limit: 500
    });

    // Map to expected format from /campaigns if needed
    return (response.data || []).map(item => ({
        id: item.campaign_id,
        name: item.campaign_name,
        objective: item.objective
    }));
}

/**
 * Fetch ads with creative data
 * @param {string} userId - User ID
 * @param {string} adAccountId - Ad account ID
 * @param {object} options - Options
 * @returns {Promise<Array>} Ads with creatives
 */
async function fetchAds(userId, adAccountId, options = {}) {
    const client = new MetaAPIClient(userId);
    const normalizedAccountId = normalizeAdAccountId(adAccountId);
    const response = await client.call(`/${normalizedAccountId}/ads`, {
        fields: 'id,name,status,creative{id,thumbnail_url,image_url,title,body}',
        limit: options.limit || 100
    });
    return response.data || [];
}

module.exports = {
    MetaAPIClient,
    trackMetaSuccess,
    trackMetaError,
    fetchAdAccounts,
    fetchInsights,
    fetchCampaigns,
    fetchAds
};
