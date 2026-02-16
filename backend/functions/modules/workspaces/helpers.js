// backend/functions/modules/workspaces/helpers.js
// Workspace helper functions

const admin = require("firebase-admin");
const { getDb, FieldValue, updateUser } = require("../shared/firestore");

// Tier specifications
const TIER_SPEC = {
    FREE: { tier: "FREE", creditsLimit: 10 },
    PRO: { tier: "PRO", creditsLimit: 50 },
    ADVANCED: { tier: "ADVANCED", creditsLimit: 500 },
};

/**
 * Ensures a default + active workspace exists for user.
 * Creates:
 * - workspaces/{wsId}
 * - workspaces/{wsId}/members/{uid}
 * - users/{uid}.defaultWorkspaceId + activeWorkspaceId
 *
 * @param {string} uid - User ID
 * @param {string} displayName - User display name
 * @param {string} email - User email
 * @returns {Promise<string>} Workspace ID
 */
async function ensureWorkspaceForUser(uid, displayName, email) {
    const db = getDb(); // Get db instance
    const userRef = db.doc(`users/${uid}`);
    const userSnap = await userRef.get();

    // Ensure user doc exists
    if (!userSnap.exists) {
        await userRef.set(
            {
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
            },
            { merge: true }
        );
    }

    const userData = (await userRef.get()).data() || {};

    // If default workspace exists, ensure active is set
    if (userData.defaultWorkspaceId) {
        if (!userData.activeWorkspaceId) {
            await userRef.set(
                {
                    activeWorkspaceId: userData.defaultWorkspaceId,
                    updatedAt: FieldValue.serverTimestamp(),
                },
                { merge: true }
            );
        }
        return userData.defaultWorkspaceId;
    }

    // Create personal workspace
    const wsRef = db.collection("workspaces").doc();
    const wsId = wsRef.id;
    const wsName = `${displayName || email || "User"} Personal`;

    // Standard month-ahead billing cycle end for FREE users
    const nowDate = new Date();
    const nowTs = admin.firestore.Timestamp.fromDate(nowDate);
    const nextMonth = new Date(nowDate);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const billingCycleEnd = admin.firestore.Timestamp.fromDate(nextMonth);

    await db.runTransaction(async (tx) => {
        tx.set(wsRef, {
            name: wsName,
            ownerId: uid,

            // Canonical Fields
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

        tx.set(
            userRef,
            {
                defaultWorkspaceId: wsId,
                activeWorkspaceId: wsId,
                updatedAt: nowTs,
                // Sync these to user doc for easy lookup if needed (duplicate is okay for search)
                tier: "FREE",
                creditsLimit: TIER_SPEC.FREE.creditsLimit,
                billingCycleEnd,
            },
            { merge: true }
        );
    });

    return wsId;
}

module.exports = {
    ensureWorkspaceForUser,
    TIER_SPEC
};
