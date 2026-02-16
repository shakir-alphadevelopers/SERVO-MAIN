// backend/functions/modules/beta/submitApplication.js
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("../shared/firestore");

/**
 * Submit a Beta Application
 */
const submitBetaApplication = onCall({ cors: true }, async (request) => {
    // Auth Check
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'The function must be called while authenticated.');
    }

    const { uid, token } = request.auth;
    const authEmail = token.email || "";
    const input = request.data;

    try {
        // Inputs
        const firstName = (input.firstName || "").trim();
        const lastName = (input.lastName || "").trim();
        const workspaceId = (input.workspaceId || "").trim();
        const platforms = Array.isArray(input.platforms) ? input.platforms : [];
        const monthlyBudget = (input.monthlyBudget || "").trim();
        const biggestChallenge = (input.biggestChallenge || "").trim();
        const feedbackConsent = Boolean(input.feedbackConsent);

        // Validation
        if (!firstName || !lastName || !monthlyBudget) {
            throw new HttpsError('invalid-argument', "Missing required fields (Name, Budget).");
        }

        const db = getDb();
        const applicationsRef = db.collection("betaApplications");

        // Duplicate Check
        const existingQuery = await applicationsRef
            .where("userId", "==", uid)
            .get();

        if (!existingQuery.empty) {
            let hasPending = false;
            let hasApproved = false;

            existingQuery.forEach(doc => {
                const data = doc.data();
                if (data.status === "pending") hasPending = true;
                if (data.status === "approved") hasApproved = true;
            });

            if (hasApproved) {
                throw new HttpsError('already-exists', "You already have beta access!");
            }
            if (hasPending) {
                throw new HttpsError('already-exists', "Your application is already under review.");
            }
        }

        // Create Application
        const newApp = {
            userId: uid,
            workspaceId: workspaceId || null,
            email: authEmail,
            firstName,
            lastName,
            platforms,
            monthlyBudget,
            biggestChallenge,
            feedbackConsent,
            status: "pending",
            createdAt: now(),
            updatedAt: now()
        };

        const docRef = await applicationsRef.add(newApp);

        logger.info(`Beta application received for ${authEmail}`);

        return { success: true, applicationId: docRef.id };

    } catch (err) {
        logger.error("submitBetaApplication error", err);
        // Re-throw HttpsErrors as is, wrap others
        if (err instanceof HttpsError) throw err;
        throw new HttpsError('internal', err.message || "Failed to submit application");
    }
});

module.exports = { submitBetaApplication };
