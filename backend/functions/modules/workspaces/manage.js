// backend/functions/modules/workspaces/manage.js
// Workspace management functions

const admin = require("firebase-admin");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { getDb } = require("../shared/firestore");
const { updateUser, isMember } = require("../shared/firestore");
const { requireAuth } = require("../shared/auth");
const { TIER_SPEC } = require("./helpers");

/**
 * Create a new workspace
 */
const createWorkspace = onCall(async (req) => {
    const uid = requireAuth(req);

    const db = getDb(); // Get db instance
    const name = String(req.data?.name || "").trim();
    if (!name) throw new HttpsError("invalid-argument", "Workspace name required");

    const wsRef = db.collection("workspaces").doc();
    const wsId = wsRef.id;
    const nowDate = new Date();
    const nowTs = admin.firestore.Timestamp.fromDate(nowDate);
    const nextMonth = new Date(nowDate);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const billingCycleEnd = admin.firestore.Timestamp.fromDate(nextMonth);

    await db.runTransaction(async (tx) => {
        tx.set(wsRef, {
            name,
            ownerId: uid,
            tier: "FREE",
            status: "active",
            creditsUsed: 0,
            creditsLimit: TIER_SPEC.FREE.creditsLimit,
            billingCycleEnd: billingCycleEnd,
            cancelAtPeriodEnd: false,
            stripeCustomerId: null,
            stripeSubscriptionId: null,

            lastStripeEventAt: null,
            lastStripeEventCreatedAt: null,
            lastStripeEventId: null,
            lastStripeEventType: null,

            createdAt: nowTs,
            updatedAt: nowTs,
        });

        tx.set(db.doc(`workspaces/${wsId}/members/${uid}`), {
            userId: uid,
            role: "owner",
            createdAt: nowTs,
        });
    });

    return { workspaceId: wsId };
});

/**
 * Switch active workspace
 */
const switchActiveWorkspace = onCall(async (req) => {
    const uid = requireAuth(req);
    const db = getDb(); // Get db instance

    const workspaceId = String(req.data?.workspaceId || "").trim();
    if (!workspaceId) throw new HttpsError("invalid-argument", "workspaceId required");

    const ok = await isMember(workspaceId, uid);
    if (!ok) throw new HttpsError("permission-denied", "Not a member of this workspace");

    await updateUser(uid, { activeWorkspaceId: workspaceId });
    return { ok: true };
});

module.exports = {
    createWorkspace,
    switchActiveWorkspace
};
