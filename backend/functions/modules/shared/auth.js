// backend/functions/modules/shared/auth.js
// Authentication utilities for Firebase Functions

const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");

/**
 * Extract UID from Authorization header
 * @param {Object} req - Express request object
 * @returns {Promise<string|null>} User ID or null
 */
async function getUidFromAuth(req) {
    try {
        const authHeader = req.headers.authorization || "";
        if (!authHeader.startsWith("Bearer ")) return null;

        const idToken = authHeader.slice("Bearer ".length).trim();
        if (!idToken) return null;

        const decoded = await admin.auth().verifyIdToken(idToken);
        return decoded?.uid || null;
    } catch (e) {
        logger.warn("getUidFromAuth failed", e);
        return null;
    }
}

/**
 * Verify authentication and throw error if not authenticated
 * @param {Object} req - Request object with auth
 * @throws {HttpsError} If not authenticated
 * @returns {string} User ID
 */
function requireAuth(req) {
    if (!req.auth || !req.auth.uid) {
        const { HttpsError } = require("firebase-functions/v2/https");
        throw new HttpsError("unauthenticated", "Login required");
    }
    return req.auth.uid;
}

module.exports = {
    getUidFromAuth,
    requireAuth
};
