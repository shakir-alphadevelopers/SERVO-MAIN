// backend/functions/modules/shared/authMiddleware.js
// Centralized authentication and authorization middleware for Firebase Functions
// Best practice: Always verify tokens server-side, never trust client-provided UIDs

const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");
const { isMember } = require("./firestore");

/**
 * Verify Firebase ID token and extract authenticated user info
 * @param {Object} req - Express request object
 * @returns {Promise<{uid: string, email: string|null}>} Verified user info
 * @throws {Error} With statusCode 401 if authentication fails
 */
async function verifyAuth(req) {
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
        const err = new Error("Missing or invalid Authorization header. Expected: Bearer <token>");
        err.statusCode = 401;
        throw err;
    }

    const idToken = authHeader.slice("Bearer ".length).trim();
    if (!idToken) {
        const err = new Error("Empty token provided");
        err.statusCode = 401;
        throw err;
    }

    try {
        const decoded = await admin.auth().verifyIdToken(idToken);
        return {
            uid: decoded.uid,
            email: decoded.email || null
        };
    } catch (e) {
        logger.warn("Token verification failed", {
            error: e.code || e.message,
            // Never log the actual token
        });
        const err = new Error("Invalid or expired token");
        err.statusCode = 401;
        throw err;
    }
}

/**
 * Verify that a user has access to a specific workspace
 * @param {string} uid - User ID (from verified token)
 * @param {string} workspaceId - Workspace ID to check access for
 * @throws {Error} With statusCode 400 if workspaceId missing, 403 if not a member
 */
async function verifyWorkspaceAccess(uid, workspaceId) {
    if (!workspaceId) {
        const err = new Error("workspaceId is required");
        err.statusCode = 400;
        throw err;
    }

    if (!uid) {
        const err = new Error("User ID is required for workspace access check");
        err.statusCode = 401;
        throw err;
    }



    const hasMembership = await isMember(workspaceId, uid);
    if (!hasMembership) {
        logger.warn("Workspace access denied", { uid, workspaceId });
        const err = new Error("You don't have access to this workspace");
        err.statusCode = 403;
        throw err;
    }
}

/**
 * Handle authentication/authorization errors and send appropriate response
 * @param {Error} err - Error object with optional statusCode
 * @param {Object} res - Express response object
 * @returns {Object} Response object
 */
function handleAuthError(err, res) {
    const statusCode = err?.statusCode || 500;
    const message = err?.message || "Authentication failed";

    return res.status(statusCode).json({
        error: message,
        code: statusCode === 401 ? "UNAUTHENTICATED" :
            statusCode === 403 ? "PERMISSION_DENIED" : "ERROR"
    });
}

module.exports = {
    verifyAuth,
    verifyWorkspaceAccess,
    handleAuthError
};
