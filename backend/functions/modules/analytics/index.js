const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");

/**
 * Record analytics event
 */
exports.recordAnalytics = onRequest(
    { cors: true, timeoutSeconds: 10 },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");

        try {
            const { event, properties, userId, timestamp } = req.body;

            if (!event) {
                return res.status(400).json({ error: 'Event name required' });
            }

            // Store in Firestore
            await admin.firestore().collection('analytics_events').add({
                event,
                properties: properties || {},
                userId: userId || null,
                timestamp: timestamp || Date.now(),
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // Log critical events
            if (['error', 'payment_failed', 'quota_exceeded'].includes(event)) {
                logger.error('critical_event', { event, properties, userId });
            }

            return res.status(200).json({ success: true });

        } catch (err) {
            logger.error('analytics.error', { error: err.message });
            return res.status(200).json({ success: false }); // Silent fail
        }
    }
);

/**
 * Get admin analytics (ONLY for your UID)
 */
exports.getAdminAnalytics = onRequest(
    { cors: true, timeoutSeconds: 30 },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");

        try {
            // Get Firebase Auth token
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return res.status(401).json({ error: 'Unauthorized - No token' });
            }

            const token = authHeader.split('Bearer ')[1];
            const decodedToken = await admin.auth().verifyIdToken(token);
            const uid = decodedToken.uid;

            // AUTHORIZED ADMINS
            const ADMIN_UIDS = [
                'Poz2W4CYm6MqgdQbtZQUKwI39uH2', // Pauls
                'iea6p9PbhHYFO2Zv4HzJ8XCyVwv2'  // Deniss
            ];

            if (!ADMIN_UIDS.includes(uid)) {
                logger.warn('analytics.unauthorized_access', { uid });
                return res.status(403).json({ error: 'Unauthorized - Admin only' });
            }

            const { range = '24h' } = req.query;

            // Calculate time window
            const now = Date.now();
            const timeWindows = {
                '1h': 3600000,
                '24h': 86400000,
                '7d': 604800000
            };
            const windowMs = timeWindows[range] || timeWindows['24h'];
            const startTime = now - windowMs;

            logger.info('analytics.query.start', { range, startTime, uid });

            // Query Firestore
            const eventsSnapshot = await admin.firestore()
                .collection('analytics_events')
                .where('timestamp', '>=', startTime)
                .orderBy('timestamp', 'desc')
                .limit(10000)
                .get();

            const events = [];
            eventsSnapshot.forEach(doc => events.push(doc.data()));

            logger.info('analytics.query.complete', { eventCount: events.length });

            // Aggregate data
            const totalEvents = events.length;
            const uniqueUsers = new Set(events.map(e => e.userId).filter(Boolean)).size;

            // Count events by type
            const eventCounts = {};
            events.forEach(e => {
                eventCounts[e.event] = (eventCounts[e.event] || 0) + 1;
            });

            const topEvents = Object.entries(eventCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .map(([event, count]) => ({ event, count }));

            // Error analysis
            const errors = events.filter(e => e.event === 'error');
            const errorRate = totalEvents > 0 ? (errors.length / totalEvents) * 100 : 0;

            const errorMessages = {};
            errors.forEach(e => {
                const msg = e.properties?.message || 'Unknown error';
                const key = msg.substring(0, 100); // Truncate long messages
                errorMessages[key] = (errorMessages[key] || 0) + 1;
            });

            const recentErrors = Object.entries(errorMessages)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([message, count]) => {
                    const errorEvent = errors.find(e =>
                        e.properties?.message?.substring(0, 100) === message
                    );
                    return {
                        message,
                        count,
                        timestamp: errorEvent?.timestamp || now
                    };
                });

            // Performance metrics
            const perfEvents = events.filter(e => e.event === 'performance');
            const avgProcessingTime = perfEvents.length > 0
                ? perfEvents.reduce((sum, e) => sum + (e.properties?.duration || 0), 0) / perfEvents.length
                : 0;

            // Feature usage
            const featureEvents = events.filter(e => e.event === 'feature_usage');
            const featureCounts = {};
            featureEvents.forEach(e => {
                const feature = e.properties?.feature || 'unknown';
                featureCounts[feature] = (featureCounts[feature] || 0) + 1;
            });

            const topFeatures = Object.entries(featureCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([feature, count]) => ({ feature, count }));

            return res.status(200).json({
                totalEvents,
                activeUsers: uniqueUsers,
                errorRate: parseFloat(errorRate.toFixed(2)),
                avgProcessingTime: Math.round(avgProcessingTime),
                topEvents,
                topFeatures,
                recentErrors,
                timeRange: range,
                generatedAt: now
            });

        } catch (err) {
            logger.error('admin.analytics.error', { error: err.message, stack: err.stack });
            return res.status(500).json({
                error: 'Failed to fetch analytics',
                details: err.message
            });
        }
    }
);
