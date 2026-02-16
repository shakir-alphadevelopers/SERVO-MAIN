// backend/functions/modules/workspaces/integrations.js
// Workspace integrations management

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getDb, isMember } = require("../shared/firestore");
const { requireAuth } = require("../shared/auth");

/**
 * Disconnect platform integration from workspace
 */
const disconnectPlatform = onCall(async (req) => {
    const uid = requireAuth(req);

    const db = getDb(); // Get db instance
    const workspaceId = String(req.data?.workspaceId || "").trim();
    const platform = String(req.data?.platform || "").trim().toUpperCase();
    if (!workspaceId || !platform) {
        throw new HttpsError("invalid-argument", "workspaceId and platform required");
    }

    const ok = await isMember(workspaceId, uid);
    if (!ok) throw new HttpsError("permission-denied", "Not a member of this workspace");

    await db.doc(`workspaces/${workspaceId}/integrations/${platform}`).delete();
    return { ok: true };
});

module.exports = {
    disconnectPlatform
};
