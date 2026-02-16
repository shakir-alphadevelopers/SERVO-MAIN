// backend/functions/modules/workspaces/ensure.js
// Workspace ensure functions

const admin = require("firebase-admin");
const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { ensureWorkspaceForUser } = require("./helpers");
const { getUidFromAuth, requireAuth } = require("../shared/auth");
const { setCors } = require("../shared/cors");

/**
 * Ensure workspace exists for user (onCall)
 */
const ensureWorkspace = onCall(async (req) => {
    const uid = requireAuth(req);
    const userRecord = await admin.auth().getUser(uid);
    const wsId = await ensureWorkspaceForUser(uid, userRecord.displayName, userRecord.email);

    return { workspaceId: wsId };
});

/**
 * Ensure workspace exists for user (HTTP fallback)
 * ✅ SECURE: Only accepts UID from verified Firebase ID token
 */
const ensureWorkspaceHttp = onRequest(async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    try {
        // ✅ SECURE: Only accept UID from verified token, never from query params
        const uid = await getUidFromAuth(req);

        if (!uid) {
            return res.status(401).json({
                error: "Unauthorized. Provide Authorization: Bearer <Firebase ID token>",
                code: "UNAUTHENTICATED"
            });
        }

        const userRecord = await admin.auth().getUser(uid);
        const wsId = await ensureWorkspaceForUser(uid, userRecord.displayName, userRecord.email);

        return res.status(200).json({ workspaceId: wsId });
    } catch (e) {
        logger.error("ensureWorkspaceHttp error", e);
        return res.status(500).json({ error: "Failed to ensure workspace" });
    }
});

module.exports = {
    ensureWorkspace,
    ensureWorkspaceHttp
};
