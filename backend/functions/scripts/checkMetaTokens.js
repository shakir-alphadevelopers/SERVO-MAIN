/**
 * Script to check Meta tokens stored in Secret Manager.
 * Helps diagnose 400 Bad Request errors by inspecting token structure and expiration.
 * 
 * Usage: node checkMetaTokens.js <userId>
 */

const { SecretManagerServiceClient } = require('@google-cloud/secret-manager');
const admin = require('firebase-admin');

// Initialize Firebase Admin (needed for project ID)
if (!admin.apps.length) {
    admin.initializeApp();
}

const secretManager = new SecretManagerServiceClient();
const GCP_PROJECT_ID = process.env.GCLOUD_PROJECT || (process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : '');

async function checkToken(userId) {
    const secretName = `projects/${GCP_PROJECT_ID}/secrets/meta-token-${userId}/versions/latest`;

    console.log(`Checking Meta token for user: ${userId}`);
    console.log(`Secret Name: ${secretName}`);

    try {
        const [version] = await secretManager.accessSecretVersion({ name: secretName });
        const payload = version.payload.data.toString('utf8');
        const rawToken = JSON.parse(payload);

        console.log('\n--- Token Information ---');
        console.log('Keys found in raw token:', Object.keys(rawToken));

        const token = {
            accessToken: rawToken.accessToken || rawToken.access_token,
            tokenType: rawToken.tokenType || rawToken.token_type,
            expiresAt: rawToken.expiresAt || rawToken.expires_at,
            adAccountId: rawToken.adAccountId || rawToken.ad_account_id
        };

        console.log('Normalized Token structure:');
        console.log(`- hasAccessToken: ${!!token.accessToken}`);
        if (token.accessToken) {
            console.log(`- accessToken (first 10 chars): ${token.accessToken.substring(0, 10)}...`);
        }
        console.log(`- tokenType: ${token.tokenType}`);
        console.log(`- expiresAt: ${token.expiresAt}`);
        console.log(`- adAccountId: ${token.adAccountId}`);

        if (token.expiresAt) {
            const expiryDate = new Date(token.expiresAt);
            const now = new Date();
            console.log(`- Status: ${expiryDate < now ? 'EXPIRED' : 'VALID'}`);
        }

        console.log('\n--- Normalization Test ---');
        console.log('Resulting object:', JSON.stringify(token, null, 2));

    } catch (error) {
        if (error.code === 5) {
            console.error('ERROR: Secret not found for this user.');
        } else {
            console.error('ERROR:', error.message);
        }
    }
}

const userId = process.argv[2];
if (!userId) {
    console.error('Usage: node checkMetaTokens.js <userId>');
    process.exit(1);
}

checkToken(userId);
