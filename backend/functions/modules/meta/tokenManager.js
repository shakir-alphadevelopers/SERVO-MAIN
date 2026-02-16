const { SecretManagerServiceClient } = require('@google-cloud/secret-manager');
const admin = require('firebase-admin');
const axios = require('axios');
const logger = require('firebase-functions/logger');
const { trackMetaSuccess, trackMetaError } = require('./trackers');

const secretManager = new SecretManagerServiceClient();
const db = admin.firestore();

// Get project ID from Firebase config
const GCP_PROJECT_ID = process.env.GCLOUD_PROJECT || (process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : '');

// Cache for app credentials (to avoid repeated Secret Manager calls)
let cachedAppCredentials = null;
let credentialsCacheTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch Meta App credentials from Secret Manager
 * @returns {Promise<{appId: string, appSecret: string}>}
 */
async function getAppCredentials() {
    // Return cached credentials if still valid
    if (cachedAppCredentials && (Date.now() - credentialsCacheTime) < CACHE_TTL) {
        return cachedAppCredentials;
    }

    try {
        const [appIdVersion] = await secretManager.accessSecretVersion({
            name: `projects/${GCP_PROJECT_ID}/secrets/META_APP_ID/versions/latest`
        });
        const [appSecretVersion] = await secretManager.accessSecretVersion({
            name: `projects/${GCP_PROJECT_ID}/secrets/META_APP_SECRET/versions/latest`
        });

        cachedAppCredentials = {
            appId: appIdVersion.payload.data.toString('utf8').trim(),
            appSecret: appSecretVersion.payload.data.toString('utf8').trim()
        };
        credentialsCacheTime = Date.now();

        logger.info('Fetched Meta app credentials from Secret Manager');
        return cachedAppCredentials;
    } catch (error) {
        logger.error('Failed to fetch Meta credentials from Secret Manager', { error: error.message });
        throw new Error('Meta app credentials not configured in Secret Manager');
    }
}

/**
 * Save Meta access token to Google Secret Manager (encrypted)
 * @param {string} userId - User ID
 * @param {object} tokenData - Token data to save
 * @returns {Promise<void>}
 */
async function saveMetaToken(userId, tokenData) {
    const secretId = `meta-token-${userId}`;
    const parent = `projects/${GCP_PROJECT_ID}`;

    const payload = JSON.stringify({
        accessToken: tokenData.accessToken,
        tokenType: tokenData.tokenType || 'user', // 'user' or 'system'
        expiresAt: tokenData.expiresAt,
        scopes: tokenData.scopes || [],
        adAccountId: tokenData.adAccountId,
        createdAt: new Date().toISOString()
    });

    try {
        // Try to create secret (first time)
        await secretManager.createSecret({
            parent,
            secretId,
            secret: {
                replication: {
                    automatic: {}
                }
            }
        });

        logger.info(`Created new secret: ${secretId}`);
    } catch (error) {
        // Secret already exists, that's ok
        if (error.code !== 6) { // 6 = ALREADY_EXISTS
            throw error;
        }
    }

    // Add new version with the token
    const secretName = `${parent}/secrets/${secretId}`;
    await secretManager.addSecretVersion({
        parent: secretName,
        payload: {
            data: Buffer.from(payload, 'utf8')
        }
    });

    // Save metadata to Firestore (NOT the token itself)
    await db.collection('users').doc(userId).update({
        metaConnected: true,
        metaTokenType: tokenData.tokenType,
        metaTokenValid: true,
        metaAdAccountId: tokenData.adAccountId,
        metaTokenExpiry: admin.firestore.Timestamp.fromDate(new Date(tokenData.expiresAt)),
        metaLastSync: null,
        metaLastError: null,
        connectedPlatforms: admin.firestore.FieldValue.arrayUnion('Meta')
    });

    logger.info(`Saved Meta token for user ${userId} to Secret Manager`);
}

/**
 * Retrieve Meta access token from Secret Manager
 * Normalized to camelCase: { accessToken, tokenType, expiresAt }
 * @param {string} userId - User ID
 * @returns {Promise<object>} Token data
 */
async function getMetaToken(userId) {
    const secretName = `projects/${GCP_PROJECT_ID}/secrets/meta-token-${userId}/versions/latest`;

    try {
        const [version] = await secretManager.accessSecretVersion({ name: secretName });
        const payload = version.payload.data.toString('utf8');
        const rawToken = JSON.parse(payload);

        // Normalize token format (handle both snake_case and camelCase)
        const token = {
            accessToken: rawToken.accessToken || rawToken.access_token,
            tokenType: rawToken.tokenType || rawToken.token_type || 'user',
            expiresAt: rawToken.expiresAt || rawToken.expires_at,
            adAccountId: rawToken.adAccountId || rawToken.ad_account_id,
            scopes: rawToken.scopes || []
        };

        // Debug logging (Safe)
        const keysFound = Object.keys(rawToken);
        logger.info(`Retrieved Meta token for ${userId}. Original keys: [${keysFound.join(', ')}]`, {
            hasAccessToken: !!token.accessToken,
            tokenType: token.tokenType,
            expiresAt: token.expiresAt
        });

        if (!token.accessToken) {
            logger.error(`Token found for ${userId} but accessToken is missing!`, { keysFound });
            throw new Error('Meta token invalid: missing access token');
        }

        // Check expiration if possible
        if (token.expiresAt) {
            const expiryDate = new Date(token.expiresAt);
            const now = new Date();
            if (expiryDate < now) {
                logger.warn(`Token for ${userId} expired at ${token.expiresAt}`);
                // We don't throw here to allow some functions to try and fail with a proper 401/403
                // but we flag it in logs.
            }
        }

        return token;
    } catch (error) {
        if (error.code === 5) { // NOT_FOUND
            logger.warn(`Meta token secret NOT_FOUND for user: ${userId}`);
            throw new Error('Meta token not found - user needs to connect');
        }
        logger.error(`Error retrieving Meta token for ${userId}: ${error.message}`);
        throw error;
    }
}

/**
 * Delete Meta token from Secret Manager
 * @param {string} userId - User ID
 * @returns {Promise<void>}
 */
async function deleteMetaToken(userId) {
    const secretName = `projects/${GCP_PROJECT_ID}/secrets/meta-token-${userId}`;

    try {
        await secretManager.deleteSecret({ name: secretName });
        logger.info(`Deleted Meta token for user ${userId}`);
    } catch (error) {
        if (error.code !== 5) { // Ignore NOT_FOUND
            logger.warn(`Failed to delete secret: ${error.message}`);
        }
    }

    // Update Firestore
    await db.collection('users').doc(userId).update({
        metaConnected: false,
        metaTokenValid: false,
        metaAdAccountId: null,
        metaTokenExpiry: null,
        connectedPlatforms: admin.firestore.FieldValue.arrayRemove('Meta', 'facebook')
    });
}

/**
 * Exchange short-lived token for long-lived token (60 days)
 * @param {string} shortToken - Short-lived access token
 * @returns {Promise<object>} Long-lived token data
 */
async function exchangeForLongLivedToken(userId, shortToken) {
    const { appId, appSecret } = await getAppCredentials();

    const response = await axios.get('https://graph.facebook.com/v21.0/oauth/access_token', {
        params: {
            grant_type: 'fb_exchange_token',
            client_id: appId,
            client_secret: appSecret,
            fb_exchange_token: shortToken
        }
    });

    await trackMetaSuccess(userId, 1, response.headers);

    const expiresIn = response.data.expires_in || 5184000; // Default 60 days
    const expiresAt = new Date(Date.now() + expiresIn * 1000);

    return {
        accessToken: response.data.access_token,
        expiresIn,
        expiresAt: expiresAt.toISOString()
    };
}

/**
 * Check token health and validity
 * @param {string} userId - User ID
 * @returns {Promise<object>} Health status
 */
async function checkTokenHealth(userId) {
    try {
        const token = await getMetaToken(userId);
        const { appId, appSecret } = await getAppCredentials();

        const response = await axios.get('https://graph.facebook.com/v21.0/debug_token', {
            params: {
                input_token: token.accessToken,
                access_token: `${appId}|${appSecret}`
            }
        });

        await trackMetaSuccess(userId, 1, response.headers);

        const data = response.data.data;

        const health = {
            isValid: data.is_valid,
            expiresAt: new Date(data.expires_at * 1000),
            scopes: data.scopes || [],
            userId: data.user_id,
            appId: data.app_id,
            needsReauth: !data.is_valid || data.expires_at * 1000 < Date.now()
        };

        // Update Firestore with health status
        await db.collection('users').doc(userId).update({
            metaTokenValid: health.isValid,
            metaTokenExpiry: admin.firestore.Timestamp.fromDate(health.expiresAt)
        });

        return health;
    } catch (error) {
        logger.error('Token health check failed', { userId, error: error.message });

        // Mark token as invalid
        await db.collection('users').doc(userId).update({
            metaTokenValid: false,
            metaLastError: error.message
        });

        await trackMetaError(userId);

        return {
            isValid: false,
            needsReauth: true,
            error: error.message
        };
    } finally {
        // Errors are tracked in catch block, but if we wanted to track any error here we could
    }
}

module.exports = {
    saveMetaToken,
    getMetaToken,
    deleteMetaToken,
    exchangeForLongLivedToken,
    checkTokenHealth,
    getAppCredentials
};
