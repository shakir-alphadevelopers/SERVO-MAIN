// backend/functions/modules/shared/logService.js
// Automatic Firestore logging for observability
// Tracks performance, errors, and AI confidence for predictive insights

const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("./firestore");
const admin = require("firebase-admin");

// ============================================================================
// CONFIGURATION
// ============================================================================

const LOG_CONFIG = {
    COLLECTION: "logs",
    MAX_LOGS_PER_USER: 1000,
    RETENTION_DAYS: 30,
    LOG_LEVELS: ["DEBUG", "INFO", "WARN", "ERROR", "CRITICAL"],
};

// ============================================================================
// LOG STORAGE
// ============================================================================

/**
 * Store a log entry in Firestore
 * @param {Object} params - Log parameters
 * @returns {Promise<string>} Log entry ID
 */
async function storeLog(params) {
    const {
        userId,
        workspaceId,
        action,
        level = "INFO",
        duration,
        success,
        errorMessage,
        metadata = {},
    } = params;

    try {
        const db = getDb();
        const logId = crypto.randomUUID();
        const logRef = db.collection(LOG_CONFIG.COLLECTION).doc(logId);

        const entry = {
            id: logId,
            userId: userId || "anonymous",
            workspaceId: workspaceId || null,
            action,
            level,
            timestamp: now(),
            duration: duration || null, // in milliseconds
            success: success !== undefined ? success : true,
            errorMessage: errorMessage || null,
            metadata: {
                environment: process.env.FUNCTIONS_EMULATOR ? "emulator" : "production",
                ...metadata,
            },
        };

        // Fire-and-forget write
        logRef.set(entry).catch(e => {
            logger.warn("logService.store.failed", { error: e.message });
        });

        return logId;
    } catch (e) {
        // Never fail the main operation due to logging
        logger.warn("logService.store.error", { error: e.message });
        return null;
    }
}

// ============================================================================
// SPECIALIZED LOG FUNCTIONS
// ============================================================================

/**
 * Log an analysis operation
 * @param {Object} params - Analysis log parameters
 */
async function logAnalysis(params) {
    const {
        userId,
        workspaceId,
        analysisType,
        dimensionCount,
        rowCount,
        duration,
        success,
        errorMessage,
        cached,
        aiConfidence,
        insightCount,
    } = params;

    return storeLog({
        userId,
        workspaceId,
        action: `analysis.${analysisType}`,
        level: success ? "INFO" : "ERROR",
        duration,
        success,
        errorMessage,
        metadata: {
            analysisType,
            dimensionCount,
            rowCount,
            cached: cached || false,
            aiConfidence,
            insightCount,
        },
    });
}

/**
 * Log an AI learning event
 * @param {Object} params - Learning log parameters
 */
async function logLearning(params) {
    const {
        userId,
        workspaceId,
        learningType, // "memory_stored", "correction", "insight_extracted"
        memoryCategory,
        success,
        errorMessage,
    } = params;

    return storeLog({
        userId,
        workspaceId,
        action: `learning.${learningType}`,
        level: success ? "INFO" : "WARN",
        success,
        errorMessage,
        metadata: {
            learningType,
            memoryCategory,
        },
    });
}

/**
 * Log an error with full context
 * @param {Object} params - Error log parameters
 */
async function logError(params) {
    const {
        userId,
        workspaceId,
        action,
        errorMessage,
        errorStack,
        requestId,
    } = params;

    return storeLog({
        userId,
        workspaceId,
        action: `error.${action}`,
        level: "ERROR",
        success: false,
        errorMessage,
        metadata: {
            stack: errorStack?.slice(0, 1000),
            requestId,
        },
    });
}

// ============================================================================
// ANALYTICS QUERIES
// ============================================================================

/**
 * Get performance statistics for a user
 * @param {string} userId - User ID
 * @param {number} days - Number of days to analyze
 * @returns {Promise<Object>} Performance statistics
 */
async function getPerformanceStats(userId, days = 7) {
    try {
        const db = getDb();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const snapshot = await db
            .collection(LOG_CONFIG.COLLECTION)
            .where("userId", "==", userId)
            .where("timestamp", ">=", admin.firestore.Timestamp.fromDate(cutoffDate))
            .orderBy("timestamp", "desc")
            .limit(500)
            .get();

        if (snapshot.empty) {
            return {
                totalOperations: 0,
                successRate: 100,
                avgDuration: 0,
                errorCount: 0,
                actionBreakdown: {},
            };
        }

        const logs = snapshot.docs.map(doc => doc.data());

        // Calculate statistics
        const totalOperations = logs.length;
        const successCount = logs.filter(l => l.success).length;
        const successRate = Math.round((successCount / totalOperations) * 100);

        const durations = logs.filter(l => l.duration).map(l => l.duration);
        const avgDuration = durations.length > 0
            ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
            : 0;

        const errorCount = logs.filter(l => !l.success).length;

        // Action breakdown
        const actionBreakdown = {};
        for (const log of logs) {
            const action = log.action || "unknown";
            if (!actionBreakdown[action]) {
                actionBreakdown[action] = { count: 0, errors: 0, avgDuration: 0, durations: [] };
            }
            actionBreakdown[action].count++;
            if (!log.success) actionBreakdown[action].errors++;
            if (log.duration) actionBreakdown[action].durations.push(log.duration);
        }

        // Calculate avg duration per action
        for (const action of Object.keys(actionBreakdown)) {
            const durs = actionBreakdown[action].durations;
            actionBreakdown[action].avgDuration = durs.length > 0
                ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length)
                : 0;
            delete actionBreakdown[action].durations;
        }

        return {
            totalOperations,
            successRate,
            avgDuration,
            errorCount,
            actionBreakdown,
            periodDays: days,
        };
    } catch (e) {
        logger.warn("logService.stats.error", { error: e.message });
        return {
            totalOperations: 0,
            successRate: 100,
            avgDuration: 0,
            errorCount: 0,
            actionBreakdown: {},
        };
    }
}

/**
 * Identify performance bottlenecks
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Bottleneck analysis
 */
async function identifyBottlenecks(userId) {
    const stats = await getPerformanceStats(userId, 14);

    const warnings = [];
    const recommendations = [];

    // Check success rate
    if (stats.successRate < 90) {
        warnings.push({
            severity: "high",
            metric: "successRate",
            value: stats.successRate,
            message: `Success rate is ${stats.successRate}%, below 90% threshold`,
        });
        recommendations.push("Review error logs for recurring issues");
    }

    // Check average duration
    if (stats.avgDuration > 30000) { // 30 seconds
        warnings.push({
            severity: "medium",
            metric: "avgDuration",
            value: stats.avgDuration,
            message: `Average operation takes ${Math.round(stats.avgDuration / 1000)}s`,
        });
        recommendations.push("Consider enabling caching for repeated analyses");
    }

    // Check for slow operations
    for (const [action, data] of Object.entries(stats.actionBreakdown)) {
        if (data.avgDuration > 45000) { // 45 seconds
            warnings.push({
                severity: "medium",
                metric: "slowOperation",
                action,
                value: data.avgDuration,
                message: `${action} takes ${Math.round(data.avgDuration / 1000)}s on average`,
            });
        }

        if (data.errors > data.count * 0.2) { // 20% error rate
            warnings.push({
                severity: "high",
                metric: "highErrorRate",
                action,
                value: Math.round((data.errors / data.count) * 100),
                message: `${action} has ${Math.round((data.errors / data.count) * 100)}% error rate`,
            });
        }
    }

    return {
        stats,
        warnings,
        recommendations,
        healthScore: calculateHealthScore(stats, warnings),
    };
}

function calculateHealthScore(stats, warnings) {
    let score = 100;

    // Deduct for success rate
    score -= Math.max(0, 100 - stats.successRate);

    // Deduct for warnings
    score -= warnings.filter(w => w.severity === "high").length * 10;
    score -= warnings.filter(w => w.severity === "medium").length * 5;

    return Math.max(0, Math.min(100, score));
}

// ============================================================================
// CLEANUP
// ============================================================================

/**
 * Cleanup old logs
 * @returns {Promise<number>} Deleted count
 */
async function cleanupOldLogs() {
    try {
        const db = getDb();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - LOG_CONFIG.RETENTION_DAYS);

        const snapshot = await db
            .collection(LOG_CONFIG.COLLECTION)
            .where("timestamp", "<", admin.firestore.Timestamp.fromDate(cutoffDate))
            .limit(500)
            .get();

        if (snapshot.empty) return 0;

        const batch = db.batch();
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        logger.info("logService.cleanup", { deleted: snapshot.size });
        return snapshot.size;
    } catch (e) {
        logger.warn("logService.cleanup.error", { error: e.message });
        return 0;
    }
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    LOG_CONFIG,
    storeLog,
    logAnalysis,
    logLearning,
    logError,
    getPerformanceStats,
    identifyBottlenecks,
    cleanupOldLogs,
};
