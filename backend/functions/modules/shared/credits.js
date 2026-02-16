// backend/functions/modules/shared/credits.js
// Credit consumption and management utilities

const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("./firestore");

/**
 * Centralized Credit Consumption with Lazy Reset (Transactional)
 * @param {string} uid - User ID
 * @param {string} workspaceId - Workspace ID
 * @returns {Promise<{success: boolean}>} Success status
 * @throws {Error} If workspace not found or credits exhausted
 */
async function consumeCredit(uid, workspaceId) {
    if (!workspaceId) throw new Error("workspaceId is required for credit consumption");


    const db = getDb(); // Get db instance
    const wsRef = db.doc(`workspaces/${workspaceId}`);
    const userRef = db.doc(`users/${uid}`);

    // Minimal logging (no sensitive data)
    logger.info("consumeCredit.start", { workspaceId, uid });

    return await db.runTransaction(async (tx) => {
        const wsSnap = await tx.get(wsRef);
        const userSnap = await tx.get(userRef);

        if (!wsSnap.exists) {
            logger.error(`❌ Workspace NOT FOUND in DB: 'workspaces/${workspaceId}'`);
            throw new Error("Workspace not found");
        }

        // We don't strictly enforce user existence for credit consumption to avoid blocking operations,
        // but it's good practice. We'll just log if missing.
        if (!userSnap.exists) {
            logger.warn(`⚠️ User NOT FOUND in DB during credit consume: 'users/${uid}'`);
        }

        logger.info(`✅ Workspace FOUND!`);
        const data = wsSnap.data();
        let creditsUsed = Number(data.creditsUsed ?? 0);
        const creditsLimit = Number(data.creditsLimit ?? 10);
        let billingCycleEnd = data.billingCycleEnd;
        const tier = data.tier || "FREE";

        // 1. Lazy Reset Logic (Workspace level)
        if (billingCycleEnd) {
            const nowMs = Date.now();
            const endMs = billingCycleEnd.toDate().getTime();

            if (nowMs >= endMs) {
                logger.info(`♻️ Cycle ended for ws=${workspaceId}. Resetting credits.`, {
                    oldEnd: billingCycleEnd.toDate(),
                    nowMs,
                });

                creditsUsed = 0;
                // Advance billingCycleEnd by 1 month
                const nextEnd = billingCycleEnd.toDate();
                nextEnd.setMonth(nextEnd.getMonth() + 1);
                billingCycleEnd = admin.firestore.Timestamp.fromDate(nextEnd);

                tx.update(wsRef, {
                    creditsUsed: 0,
                    billingCycleEnd,
                    updatedAt: now(), // Use helper
                });
            }
        }

        // 2. Check if credits available
        if (creditsUsed >= creditsLimit) {
            const msg = `Credit limit reached (${creditsUsed}/${creditsLimit}) for tier=${tier}`;
            logger.warn(msg, { uid, workspaceId, tier, creditsUsed, creditsLimit });
            throw new Error(msg);
        }

        // 3. Increment creditsUsed (Workspace)
        const newUsed = creditsUsed + 1;
        tx.update(wsRef, {
            creditsUsed: newUsed,
            updatedAt: now(), // Use helper
        });

        // 4. Increment creditsUsed (User Personal)
        // Note: User credits don't have a limit check here, they are just for tracking stats.
        if (userSnap.exists) {
            const userData = userSnap.data();
            const userCreditsUsed = Number(userData.creditsUsed ?? 0) + 1;
            tx.update(userRef, {
                creditsUsed: userCreditsUsed,
                // We don't update updatedAt here to avoid triggering other listeners unnecessarily, unless needed.
            });
            logger.info(`👤 User personal credit incremented: ${userCreditsUsed}`);
        }

        logger.info(`✅ Credit consumed: ws=${workspaceId}, used=${newUsed}/${creditsLimit}`);
        return { success: true };
    });
}

module.exports = {
    consumeCredit
};
