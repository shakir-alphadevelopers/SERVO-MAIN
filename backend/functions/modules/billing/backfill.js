// backend/functions/modules/billing/backfill.js
// Backfill subscription link utility

const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { setCors, readInput } = require("../shared/cors");
const { getDb, now } = require("../shared/firestore");

/**
 * Backfill subscription link for existing subscriptions
 */
const backfillSubscriptionLink = onRequest(async (req, res) => {
    setCors(req, res);
    const db = getDb(); // Get db instance
    const { uid, customerId, subscriptionId, workspaceId } = readInput(req);

    if (!uid || !customerId || !subscriptionId || !workspaceId) {
        return res.status(400).send("Missing params: uid, customerId, subscriptionId, workspaceId");
    }

    try {
        await db.doc(`users/${uid}`).set({ stripeCustomerId: customerId, updatedAt: now() }, { merge: true });

        await db.doc(`workspaces/${workspaceId}`).set(
            {
                stripeCustomerId: customerId,
                stripeSubscriptionId: subscriptionId,
                updatedAt: now(),
            },
            { merge: true }
        );

        await db.doc(`stripe_customers/${customerId}`).set({ uid, updatedAt: now() }, { merge: true });

        logger.info(`✅ Backfilled: uid=${uid}, ws=${workspaceId}, sub=${subscriptionId}`);
        return res.status(200).send("OK");
    } catch (e) {
        logger.error("backfillSubscriptionLink error", e);
        return res.status(500).send("Failed");
    }
});

module.exports = {
    backfillSubscriptionLink
};
