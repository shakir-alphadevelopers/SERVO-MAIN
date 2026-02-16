// backend/functions/modules/beta/manageApplication.js
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { getDb, now, updateUser } = require("../shared/firestore");

// TODO: Replace with actual admin email(s) or move to config
const ADMIN_EMAILS = [
    "paulsrubenis@gmail.com",
    "demo@adpilot.ai",
    "deniss.osins@gmail.com"
];

/**
 * Approve or Reject a Beta Application
 */
const manageBetaApplication = onCall({ cors: true }, async (request) => {
    // Auth Check
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'The function must be called while authenticated.');
    }

    const { uid, token } = request.auth;
    const email = token.email || "";

    try {
        // Simple Admin Check (Server-side)
        if (!ADMIN_EMAILS.includes(email) && !email.includes("admin")) {
            logger.warn(`Unauthorized beta management attempt by ${email}`);
            throw new HttpsError('permission-denied', "Unauthorized");
        }

        const input = request.data;
        const applicationId = (input.applicationId || "").trim();
        const action = (input.action || "").trim(); // "approve" | "reject"

        if (!applicationId || !["approve", "reject"].includes(action)) {
            throw new HttpsError('invalid-argument', "Invalid parameters. Action must be 'approve' or 'reject'.");
        }

        const db = getDb();
        const appRef = db.doc(`betaApplications/${applicationId}`);
        const appSnap = await appRef.get();

        if (!appSnap.exists) {
            throw new HttpsError('not-found', "Application not found");
        }

        const appData = appSnap.data();
        const targetUserId = appData.userId;

        if (action === "approve") {
            // 1. Update Application
            await appRef.update({
                status: "approved",
                reviewedAt: now(),
                reviewedBy: email
            });

            // 2. Update User Profile
            await updateUser(targetUserId, {
                isBetaUser: true,
                betaApprovedAt: now(),
                tier: "pro" // OPTIONAL: Auto-upgrade beta users to Pro
            });

            logger.info(`Beta user APPROVED: ${targetUserId} by ${email}`);

        } else if (action === "reject") {
            await appRef.update({
                status: "rejected",
                reviewedAt: now(),
                reviewedBy: email
            });

            logger.info(`Beta user REJECTED: ${targetUserId} by ${email}`);
        }

        return { success: true, action };

    } catch (err) {
        logger.error("manageBetaApplication error", err);
        if (err instanceof HttpsError) throw err;
        throw new HttpsError('internal', err.message || "Failed to process application");
    }
});

module.exports = { manageBetaApplication };
