const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');

/**
 * Global Tracking: Meta API Success
 */
async function trackMetaSuccess(userId, count = 1, headers = null) {
    if (!userId || count <= 0) return;

    // Extract Meta-specific rate limit headers if present
    let throttleMetrics = null;
    if (headers) {
        try {
            // Meta headers are often JSON strings in these fields
            const parseHeader = (h) => {
                if (!h) return null;
                try { return typeof h === 'string' ? JSON.parse(h) : h; } catch (e) { return h; }
            };

            throttleMetrics = {
                businessUseCase: parseHeader(headers['x-business-use-case']),
                adAccountUsage: parseHeader(headers['x-ad-account-usage']),
                insightsThrottle: parseHeader(headers['x-fb-ads-insights-throttle']),
                fbTraceId: headers['x-fb-trace-id']
            };
        } catch (e) {
            logger.warn('Failed to parse Meta throttle headers', { error: e.message });
        }
    }

    // Debug logging for tracking verification
    console.log(`📊 [TRACK] Meta success x${count} for user ${userId} at ${new Date().toISOString()}`);

    try {
        const db = admin.firestore();
        const dateStr = new Date().toISOString().split('T')[0];

        // Update user-specific stats
        const userUpdate = db.collection('users').doc(userId).update({
            'metaUsage.last15d.successCalls': admin.firestore.FieldValue.increment(count),
            'metaUsage.lastSuccessAt': admin.firestore.Timestamp.now()
        }).catch(err => logger.warn('Failed to update user meta stats', { userId, error: err.message }));

        // Update global daily stats for the admin monitor
        const globalData = {
            successCalls: admin.firestore.FieldValue.increment(count),
            lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        };

        // If we have fresh throttle metrics, attach them to global health
        if (throttleMetrics) {
            globalData.latestThrottle = throttleMetrics;
        }

        const globalUpdate = db.collection('metaStatsGlobal').doc(dateStr).set(globalData, { merge: true })
            .catch(err => logger.warn('Failed to update global meta stats', { error: err.message }));

        await Promise.all([userUpdate, globalUpdate]);
    } catch (error) {
        logger.error('trackMetaSuccess failed', { userId, error: error.message });
    }
}

/**
 * Global Tracking: Meta API Error
 */
async function trackMetaError(userId, count = 1) {
    if (!userId || count <= 0) return;

    // Debug logging for tracking verification
    console.log(`📊 [TRACK] Meta error x${count} for user ${userId} at ${new Date().toISOString()}`);

    try {
        const db = admin.firestore();
        const dateStr = new Date().toISOString().split('T')[0];

        // Update user-specific stats
        const userUpdate = db.collection('users').doc(userId).update({
            'metaUsage.last15d.errorCalls': admin.firestore.FieldValue.increment(count),
            'metaUsage.lastErrorAt': admin.firestore.Timestamp.now()
        }).catch(err => logger.warn('Failed to update user user-specific error stats', { userId, error: err.message }));

        // Update global daily stats for the admin monitor
        const globalUpdate = db.collection('metaStatsGlobal').doc(dateStr).set({
            errorCalls: admin.firestore.FieldValue.increment(count),
            lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(err => logger.warn('Failed to update global error stats', { error: err.message }));

        await Promise.all([userUpdate, globalUpdate]);
    } catch (error) {
        logger.error('trackMetaError failed', { userId, error: error.message });
    }
}

module.exports = {
    trackMetaSuccess,
    trackMetaError
};
