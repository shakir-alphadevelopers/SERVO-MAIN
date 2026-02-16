const { onRequest } = require('firebase-functions/v2/https');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const axios = require('axios');
const logger = require('firebase-functions/logger');
const { saveMetaToken, exchangeForLongLivedToken, checkTokenHealth } = require('./modules/meta/tokenManager');
const { fetchAdAccounts, trackMetaSuccess, trackMetaError } = require('./modules/meta/apiClient');

// Only FRONTEND_URL from env - credentials come from Secret Manager
// --- ENVIRONMENT CONFIGURATION ---
const PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : 'gen-lang-client-0164773555';

// Mapping projects to their public domains
const ENV_CONFIGS = {
    'gen-lang-client-0164773555': {
        frontendUrl: 'https://servoad.com',
        hostingUrl: 'https://servoad.com'
    },
    'adpilot-development': {
        frontendUrl: 'https://adpilot-development.web.app',
        hostingUrl: 'https://adpilot-development.web.app'
    },
    'default': {
        frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
        hostingUrl: process.env.HOSTING_URL || `https://${PROJECT_ID}.web.app`
    }
};

const currentEnv = ENV_CONFIGS[PROJECT_ID] || ENV_CONFIGS['default'];
const FRONTEND_URL = currentEnv.frontendUrl;
const HOSTING_URL = currentEnv.hostingUrl;

// Define secrets
const metaAppId = defineSecret('META_APP_ID');
const metaAppSecret = defineSecret('META_APP_SECRET');

/**
 * OAuth callback handler - exchanges code for token and saves to Secret Manager
 */
exports.metaOAuthCallback = onRequest({ cors: true, secrets: [metaAppId, metaAppSecret] }, async (req, res) => {
    const { code, state } = req.query;

    let userId = state;
    let frontendUrl = FRONTEND_URL;
    let returnPath = '/profile'; // Default return path

    // Try to parse state as JSON (Base64 encoded) for dynamic redirect
    try {
        if (state) {
            const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf-8'));
            logger.info('Decoded OAuth state', { decodedState });

            if (decodedState.userId) {
                userId = decodedState.userId;
            }
            if (decodedState.frontendUrl) {
                frontendUrl = decodedState.frontendUrl;
            }
            // ✅ NEW: Support custom return path
            if (decodedState.returnPath) {
                returnPath = decodedState.returnPath;
            }
        }
    } catch (e) {
        // Fallback: state is just userId (legacy/simple)
        logger.warn('Failed to parse state as JSON, using as userId', { state, error: e.message });
        userId = state;
    }

    if (!code || !userId) {
        logger.error('OAuth callback missing parameters', { code: !!code, userId: !!userId });
        return res.redirect(`${frontendUrl}${returnPath}?meta=error&reason=missing_params`);
    }

    try {
        logger.info('Processing OAuth callback', { userId, frontendUrl, returnPath });

        // Fetch app credentials from Secrets
        const appId = metaAppId.value();
        const appSecret = metaAppSecret.value();

        // 1. Exchange authorization code for short-lived token
        // MUST match the redirect_uri used in the initial request
        const redirectUri = `${HOSTING_URL}/metaOAuthCallback`;

        logger.info('Exchanging code for token', { redirectUri });

        const tokenResponse = await axios.get('https://graph.facebook.com/v21.0/oauth/access_token', {
            params: {
                client_id: appId,
                client_secret: appSecret,
                redirect_uri: redirectUri,
                code
            }
        });
        await trackMetaSuccess(userId, 1, tokenResponse.headers);

        const shortToken = tokenResponse.data.access_token;
        logger.info('Received short-lived token', { userId });

        // 2. Exchange for long-lived token (60 days)
        const longLivedToken = await exchangeForLongLivedToken(userId, shortToken);
        logger.info('Exchanged for long-lived token', { userId, expiresAt: longLivedToken.expiresAt });

        // 3. Verify token and get permissions
        const debugResponse = await axios.get('https://graph.facebook.com/v21.0/debug_token', {
            params: {
                input_token: longLivedToken.accessToken,
                access_token: `${appId}|${appSecret}`
            }
        });
        await trackMetaSuccess(userId, 1, debugResponse.headers);

        const tokenData = debugResponse.data.data;

        if (!tokenData.is_valid) {
            logger.error('Token validation failed', { userId, tokenData });
            throw new Error('Token validation failed');
        }

        logger.info('Token validated', { userId, scopes: tokenData.scopes });

        // 4. Get ad account ID
        const adAccountsResponse = await axios.get('https://graph.facebook.com/v21.0/me/adaccounts', {
            params: {
                access_token: longLivedToken.accessToken,
                fields: 'id,account_id,name,currency,account_status'
            }
        });
        await trackMetaSuccess(userId, 1, adAccountsResponse.headers);

        const adAccounts = adAccountsResponse.data.data || [];
        const primaryAdAccount = adAccounts[0];

        if (!primaryAdAccount) {
            logger.warn('No ad accounts found', { userId });
            return res.redirect(`${frontendUrl}${returnPath}?meta=error&reason=no_ad_accounts`);
        }

        logger.info('Found ad accounts', {
            userId,
            count: adAccounts.length,
            primary: primaryAdAccount.id,
            accounts: adAccounts.map(a => ({ id: a.id, name: a.name }))
        });

        // 5. Save to Secret Manager
        await saveMetaToken(userId, {
            accessToken: longLivedToken.accessToken,
            tokenType: 'user',
            expiresAt: longLivedToken.expiresAt,
            scopes: tokenData.scopes,
            adAccountId: primaryAdAccount.id
        });

        logger.info('Meta connection successful', {
            userId,
            adAccountId: primaryAdAccount.id,
            redirectTo: `${frontendUrl}${returnPath}`
        });

        // 6. Redirect back to app with success params
        const successUrl = `${frontendUrl}${returnPath}?meta=connected&account=${encodeURIComponent(primaryAdAccount.name)}`;
        logger.info('Redirecting to', { successUrl });
        res.redirect(successUrl);

    } catch (error) {
        logger.error('OAuth callback failed', {
            userId,
            error: error.message,
            stack: error.stack,
            response: error.response?.data
        });

        // Determine error reason for frontend
        let reason = 'oauth_failed';
        if (error.response?.data?.error?.message) {
            const msg = error.response.data.error.message.toLowerCase();
            if (msg.includes('expired')) reason = 'code_expired';
            if (msg.includes('invalid')) reason = 'invalid_code';
            if (msg.includes('permission')) reason = 'permission_denied';
        }

        await trackMetaError(userId);
        res.redirect(`${frontendUrl}${returnPath}?meta=error&reason=${reason}`);
    }
});

/**
 * Check Meta token health
 */
exports.checkMetaTokenHealth = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        logger.info('Checking token health', { userId });
        const health = await checkTokenHealth(userId);
        logger.info('Token health result', { userId, isValid: health.isValid, needsReauth: health.needsReauth });
        return health;
    } catch (error) {
        logger.error('Token health check failed', { userId, error: error.message });

        // Return a structured response instead of throwing for "not found" cases
        if (error.message.includes('not found') || error.message.includes('needs to connect')) {
            return {
                isValid: false,
                needsReauth: true,
                error: 'No Meta connection found'
            };
        }

        throw new HttpsError('internal', error.message);
    }
});

/**
 * Fetch user's Meta ad accounts
 */
exports.fetchMetaAdAccounts = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        logger.info('Fetching ad accounts', { userId });
        const accounts = await fetchAdAccounts(userId);
        logger.info('Fetched ad accounts', { userId, count: accounts.length });
        return { accounts };
    } catch (error) {
        logger.error('Fetch ad accounts failed', { userId, error: error.message });

        if (error.message.includes('needs to reconnect') || error.message.includes('Token invalid')) {
            throw new HttpsError('permission-denied', 'Token invalid - please reconnect your Meta account');
        }

        throw new HttpsError('internal', error.message);
    }
});

/**
 * Initiate Meta OAuth flow (returns auth URL)
 */
exports.getMetaAuthUrl = onCall({ secrets: [metaAppId] }, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    // Get frontend URL from request (params)
    const frontendUrl = request.data?.frontendUrl || FRONTEND_URL;

    // ✅ NEW: Support custom return path (e.g., '/meta-analysis' or '/meta-dashboard')
    const returnPath = request.data?.returnPath || '/profile';

    // Fetch app ID from Secrets
    const appId = metaAppId.value();

    // Use Firebase Hosting URL or custom domain
    const redirectUri = `${HOSTING_URL}/metaOAuthCallback`;

    // State: Encode userId, frontendUrl, and returnPath
    const stateObj = { userId, frontendUrl, returnPath };
    const state = Buffer.from(JSON.stringify(stateObj)).toString('base64');

    const authUrl = `https://www.facebook.com/v21.0/dialog/oauth?` +
        `client_id=${appId}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&state=${state}` +
        `&scope=ads_read,ads_management,business_management,pages_read_engagement`;

    logger.info('Generated auth URL', { userId, frontendUrl, returnPath, redirectUri });

    return { authUrl };
});

/**
 * Disconnect Meta account
 */
exports.disconnectMeta = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        const { deleteMetaToken } = require('./modules/meta/tokenManager');
        await deleteMetaToken(userId);
        logger.info('Meta account disconnected', { userId });
        return { success: true };
    } catch (error) {
        logger.error('Disconnect Meta failed', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});