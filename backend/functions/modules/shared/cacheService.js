// backend/functions/modules/shared/cacheService.js
// Enterprise-grade caching for analysis results
// Reduces redundant AI calls and improves response times

const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("./firestore");

// ============================================================================
// CONFIGURATION
// ============================================================================

const CACHE_CONFIG = {
    COLLECTION: "analysis_cache",
    TTL_HOURS: 24,           // Cache expiry (24 hours)
    MAX_RESULT_SIZE: 500_000, // 500KB max cached result
    ENABLED: true,            // Feature flag
};

// ============================================================================
// CACHE KEY GENERATION
// ============================================================================

/**
 * Generate a deterministic cache key from analysis inputs
 * @param {Object} params - Analysis parameters
 * @returns {string} SHA-256 hash as cache key
 */
function generateCacheKey(params) {
    const { csvText, analysisType, language, workspaceId } = params;

    // Create a canonical representation for hashing
    const canonical = JSON.stringify({
        // Content hash (not full text - more efficient)
        contentHash: crypto.createHash("md5").update(csvText || "").digest("hex"),
        contentLength: (csvText || "").length,
        analysisType: analysisType || "csv",
        language: language || "ENG",
        // Include workspace for isolation
        workspaceId,
    });

    return crypto.createHash("sha256").update(canonical).digest("hex");
}

/**
 * Generate cache key for multi-dimension analysis
 * @param {Array} dimensions - Array of dimension objects
 * @param {string} language - Analysis language
 * @param {string} workspaceId - Workspace ID
 * @returns {string} Cache key
 */
function generateMultiDimensionCacheKey(dimensions, language, workspaceId) {
    const dimensionHashes = dimensions.map(d => ({
        type: d.dimensionType,
        hash: crypto.createHash("md5").update(d.csvText || "").digest("hex"),
        rows: d.rowCount,
    }));

    const canonical = JSON.stringify({
        dimensions: dimensionHashes,
        language: language || "ENG",
        workspaceId,
    });

    return crypto.createHash("sha256").update(canonical).digest("hex");
}

// ============================================================================
// CACHE OPERATIONS
// ============================================================================

/**
 * Get cached analysis result
 * @param {string} cacheKey - Cache key
 * @returns {Promise<Object|null>} Cached result or null
 */
async function getCachedResult(cacheKey) {
    if (!CACHE_CONFIG.ENABLED) return null;

    try {
        const db = getDb();
        const docRef = db.collection(CACHE_CONFIG.COLLECTION).doc(cacheKey);
        const snap = await docRef.get();

        if (!snap.exists) {
            logger.info("cache.miss", { cacheKey: cacheKey.slice(0, 16) });
            return null;
        }

        const data = snap.data();

        // Check TTL
        if (data.expiresAt && data.expiresAt.toDate() < new Date()) {
            logger.info("cache.expired", { cacheKey: cacheKey.slice(0, 16) });
            // Fire-and-forget cleanup
            docRef.delete().catch(() => { });
            return null;
        }

        logger.info("cache.hit", {
            cacheKey: cacheKey.slice(0, 16),
            age: Date.now() - data.createdAt.toDate().getTime()
        });

        // Update access stats (fire-and-forget)
        docRef.update({
            lastAccessedAt: now(),
            accessCount: (data.accessCount || 0) + 1
        }).catch(() => { });

        return data.result;
    } catch (e) {
        logger.warn("cache.get.error", { error: e.message });
        return null;
    }
}

/**
 * Store analysis result in cache
 * @param {string} cacheKey - Cache key
 * @param {Object} result - Analysis result to cache
 * @param {Object} metadata - Additional metadata
 * @returns {Promise<boolean>} Success status
 */
async function setCachedResult(cacheKey, result, metadata = {}) {
    if (!CACHE_CONFIG.ENABLED) return false;

    try {
        // Check result size
        const resultSize = JSON.stringify(result).length;
        if (resultSize > CACHE_CONFIG.MAX_RESULT_SIZE) {
            logger.info("cache.skip.too_large", {
                cacheKey: cacheKey.slice(0, 16),
                size: resultSize
            });
            return false;
        }

        const db = getDb();
        const docRef = db.collection(CACHE_CONFIG.COLLECTION).doc(cacheKey);

        // Calculate expiry
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + CACHE_CONFIG.TTL_HOURS);

        await docRef.set({
            result,
            metadata: {
                analysisType: metadata.analysisType,
                dimensionCount: metadata.dimensionCount,
                rowCount: metadata.rowCount,
                language: metadata.language,
                workspaceId: metadata.workspaceId,
            },
            createdAt: now(),
            expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
            lastAccessedAt: now(),
            accessCount: 0,
            resultSize,
        });

        logger.info("cache.set", {
            cacheKey: cacheKey.slice(0, 16),
            size: resultSize,
            ttlHours: CACHE_CONFIG.TTL_HOURS
        });

        return true;
    } catch (e) {
        logger.warn("cache.set.error", { error: e.message });
        return false;
    }
}

/**
 * Invalidate cache for a workspace (e.g., when new data uploaded)
 * @param {string} workspaceId - Workspace ID
 * @returns {Promise<number>} Number of entries invalidated
 */
async function invalidateWorkspaceCache(workspaceId) {
    if (!CACHE_CONFIG.ENABLED) return 0;

    try {
        const db = getDb();
        const snapshot = await db
            .collection(CACHE_CONFIG.COLLECTION)
            .where("metadata.workspaceId", "==", workspaceId)
            .limit(100) // Batch delete
            .get();

        if (snapshot.empty) return 0;

        const batch = db.batch();
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        logger.info("cache.invalidate", { workspaceId, count: snapshot.size });
        return snapshot.size;
    } catch (e) {
        logger.warn("cache.invalidate.error", { error: e.message });
        return 0;
    }
}

/**
 * Cleanup expired cache entries (scheduled job)
 * @returns {Promise<number>} Number of entries deleted
 */
async function cleanupExpiredCache() {
    try {
        const db = getDb();
        const now = admin.firestore.Timestamp.now();

        const snapshot = await db
            .collection(CACHE_CONFIG.COLLECTION)
            .where("expiresAt", "<", now)
            .limit(500) // Batch size
            .get();

        if (snapshot.empty) return 0;

        const batch = db.batch();
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        logger.info("cache.cleanup", { deleted: snapshot.size });
        return snapshot.size;
    } catch (e) {
        logger.warn("cache.cleanup.error", { error: e.message });
        return 0;
    }
}

// Import admin for Timestamp
const admin = require("firebase-admin");

module.exports = {
    generateCacheKey,
    generateMultiDimensionCacheKey,
    getCachedResult,
    setCachedResult,
    invalidateWorkspaceCache,
    cleanupExpiredCache,
    CACHE_CONFIG,
};
