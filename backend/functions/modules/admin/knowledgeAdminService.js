// backend/functions/modules/admin/knowledgeAdminService.js
// Admin tools for AI memory curation, pruning, and promotion

const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("../shared/firestore");
const admin = require("firebase-admin");

// ============================================================================
// CONFIGURATION
// ============================================================================

const ADMIN_CONFIG = {
    MEMORIES_COLLECTION: "ai_memories",
    GLOBAL_COLLECTION: "global_knowledge",
    ARCHIVE_COLLECTION: "ai_memories_archive",
    DECAY_DAYS: 60,              // Days without access before decay
    CONFLICT_SIMILARITY: 0.85,   // Threshold for conflict detection
    MAX_BATCH_SIZE: 500,
};

// ============================================================================
// MEMORY LISTING & FILTERING (Admin Explorer)
// ============================================================================

/**
 * List memories with filtering options (Admin only)
 * @param {Object} params - Filter parameters
 * @returns {Promise<Object>} Paginated memory list
 */
async function listMemories(params) {
    const {
        userId = null,       // Filter by user (null = all users)
        category = null,     // Filter by category
        minImportance = 0,   // Minimum importance score
        startDate = null,    // Created after
        endDate = null,      // Created before
        staleOnly = false,   // Only show stale memories
        limit = 50,
        offset = 0,
    } = params;

    try {
        const db = getDb();
        let query = db.collection(ADMIN_CONFIG.MEMORIES_COLLECTION);

        // Apply filters
        if (userId) {
            query = query.where("userId", "==", userId);
        }

        if (category) {
            query = query.where("category", "==", category);
        }

        if (minImportance > 0) {
            query = query.where("importance", ">=", minImportance);
        }

        if (startDate) {
            query = query.where("createdAt", ">=", admin.firestore.Timestamp.fromDate(new Date(startDate)));
        }

        if (endDate) {
            query = query.where("createdAt", "<=", admin.firestore.Timestamp.fromDate(new Date(endDate)));
        }

        // Order and paginate
        query = query.orderBy("createdAt", "desc").limit(limit).offset(offset);

        const snapshot = await query.get();

        const memories = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: data.id,
                userId: data.userId,
                category: data.category,
                content: data.content,
                importance: data.importance,
                accessCount: data.accessCount || 0,
                lastAccessedAt: data.lastAccessedAt?.toDate?.() || null,
                createdAt: data.createdAt?.toDate?.() || null,
                isStale: isMemoryStale(data),
            };
        });

        // Filter stale if requested (post-query)
        const finalMemories = staleOnly
            ? memories.filter(m => m.isStale)
            : memories;

        return {
            memories: finalMemories,
            count: finalMemories.length,
            offset,
            limit,
        };
    } catch (e) {
        logger.error("admin.listMemories.error", { error: e.message });
        throw e;
    }
}

/**
 * Check if a memory is stale (not accessed recently)
 */
function isMemoryStale(memoryData) {
    if (!memoryData.lastAccessedAt) return true;

    const lastAccess = memoryData.lastAccessedAt.toDate?.() || new Date(0);
    const daysSinceAccess = (Date.now() - lastAccess.getTime()) / (1000 * 60 * 60 * 24);

    return daysSinceAccess > ADMIN_CONFIG.DECAY_DAYS;
}

/**
 * Get memory statistics for admin dashboard
 */
async function getMemoryStats() {
    try {
        const db = getDb();

        // Get counts by category
        const snapshot = await db
            .collection(ADMIN_CONFIG.MEMORIES_COLLECTION)
            .limit(5000)
            .get();

        const stats = {
            totalMemories: snapshot.size,
            byCategory: {},
            byUser: {},
            staleCount: 0,
            avgImportance: 0,
            avgAccessCount: 0,
        };

        let totalImportance = 0;
        let totalAccessCount = 0;

        snapshot.docs.forEach(doc => {
            const data = doc.data();

            // By category
            stats.byCategory[data.category] = (stats.byCategory[data.category] || 0) + 1;

            // By user (count only)
            stats.byUser[data.userId] = (stats.byUser[data.userId] || 0) + 1;

            // Stale check
            if (isMemoryStale(data)) stats.staleCount++;

            // Averages
            totalImportance += data.importance || 0;
            totalAccessCount += data.accessCount || 0;
        });

        stats.avgImportance = snapshot.size > 0
            ? Math.round((totalImportance / snapshot.size) * 100) / 100
            : 0;
        stats.avgAccessCount = snapshot.size > 0
            ? Math.round((totalAccessCount / snapshot.size) * 10) / 10
            : 0;
        stats.uniqueUsers = Object.keys(stats.byUser).length;

        // Don't expose user IDs in stats
        delete stats.byUser;

        return stats;
    } catch (e) {
        logger.error("admin.getMemoryStats.error", { error: e.message });
        throw e;
    }
}

// ============================================================================
// MEMORY CRUD OPERATIONS
// ============================================================================

/**
 * Update a memory (Admin only)
 */
async function updateMemory(memoryId, updates) {
    const allowedFields = ["content", "category", "importance", "metadata"];

    const sanitizedUpdates = {};
    for (const field of allowedFields) {
        if (updates[field] !== undefined) {
            sanitizedUpdates[field] = updates[field];
        }
    }

    sanitizedUpdates.updatedAt = now();
    sanitizedUpdates.updatedByAdmin = true;

    try {
        const db = getDb();
        await db.collection(ADMIN_CONFIG.MEMORIES_COLLECTION).doc(memoryId).update(sanitizedUpdates);

        logger.info("admin.updateMemory", { memoryId });
        return { success: true };
    } catch (e) {
        logger.error("admin.updateMemory.error", { memoryId, error: e.message });
        throw e;
    }
}

/**
 * Delete a memory (Admin only)
 */
async function deleteMemory(memoryId, reason = "admin_action") {
    try {
        const db = getDb();
        const memRef = db.collection(ADMIN_CONFIG.MEMORIES_COLLECTION).doc(memoryId);

        // Archive before delete
        const memSnap = await memRef.get();
        if (memSnap.exists) {
            const archiveData = {
                ...memSnap.data(),
                deletedAt: now(),
                deleteReason: reason,
            };
            await db.collection(ADMIN_CONFIG.ARCHIVE_COLLECTION).doc(memoryId).set(archiveData);
        }

        await memRef.delete();

        logger.info("admin.deleteMemory", { memoryId, reason });
        return { success: true };
    } catch (e) {
        logger.error("admin.deleteMemory.error", { memoryId, error: e.message });
        throw e;
    }
}

/**
 * Bulk delete memories
 */
async function bulkDeleteMemories(memoryIds, reason = "admin_bulk_action") {
    const db = getDb();
    let deleted = 0;

    // Process in batches
    for (let i = 0; i < memoryIds.length; i += ADMIN_CONFIG.MAX_BATCH_SIZE) {
        const batch = db.batch();
        const batchIds = memoryIds.slice(i, i + ADMIN_CONFIG.MAX_BATCH_SIZE);

        for (const id of batchIds) {
            batch.delete(db.collection(ADMIN_CONFIG.MEMORIES_COLLECTION).doc(id));
        }

        await batch.commit();
        deleted += batchIds.length;
    }

    logger.info("admin.bulkDeleteMemories", { count: deleted, reason });
    return { deleted };
}

// ============================================================================
// DECAY / PRUNING ALGORITHM
// ============================================================================

/**
 * Find and archive stale memories (Scheduled cleanup)
 * @returns {Promise<Object>} Cleanup results
 */
async function pruneStaleMemories() {
    try {
        const db = getDb();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - ADMIN_CONFIG.DECAY_DAYS);

        // Find memories not accessed since cutoff
        const snapshot = await db
            .collection(ADMIN_CONFIG.MEMORIES_COLLECTION)
            .where("lastAccessedAt", "<", admin.firestore.Timestamp.fromDate(cutoffDate))
            .where("importance", "<", 0.8) // Don't prune high-importance
            .limit(ADMIN_CONFIG.MAX_BATCH_SIZE)
            .get();

        if (snapshot.empty) {
            return { archived: 0, message: "No stale memories found" };
        }

        const batch = db.batch();
        const archiveBatch = db.batch();

        snapshot.docs.forEach(doc => {
            const data = doc.data();

            // Archive
            archiveBatch.set(
                db.collection(ADMIN_CONFIG.ARCHIVE_COLLECTION).doc(doc.id),
                { ...data, archivedAt: now(), archiveReason: "decay" }
            );

            // Delete from main collection
            batch.delete(doc.ref);
        });

        await archiveBatch.commit();
        await batch.commit();

        logger.info("admin.pruneStaleMemories", { archived: snapshot.size });
        return { archived: snapshot.size };
    } catch (e) {
        logger.error("admin.pruneStaleMemories.error", { error: e.message });
        throw e;
    }
}

// ============================================================================
// CONFLICT DETECTION
// ============================================================================

/**
 * Find potential memory conflicts for a user
 * (Memories with similar content but different conclusions)
 */
async function detectConflicts(userId) {
    try {
        const db = getDb();

        // Get user's correction memories (most likely to conflict)
        const snapshot = await db
            .collection(ADMIN_CONFIG.MEMORIES_COLLECTION)
            .where("userId", "==", userId)
            .where("category", "==", "correction")
            .orderBy("createdAt", "desc")
            .limit(100)
            .get();

        if (snapshot.size < 2) {
            return { conflicts: [], message: "Not enough memories to detect conflicts" };
        }

        const memories = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate?.(),
        }));

        // Simple conflict detection: find memories about same topic
        const conflicts = [];

        for (let i = 0; i < memories.length; i++) {
            for (let j = i + 1; j < memories.length; j++) {
                const similarity = calculateContentSimilarity(
                    memories[i].content,
                    memories[j].content
                );

                if (similarity > ADMIN_CONFIG.CONFLICT_SIMILARITY) {
                    conflicts.push({
                        memory1: {
                            id: memories[i].id,
                            content: memories[i].content?.slice(0, 200),
                            createdAt: memories[i].createdAt,
                        },
                        memory2: {
                            id: memories[j].id,
                            content: memories[j].content?.slice(0, 200),
                            createdAt: memories[j].createdAt,
                        },
                        similarity: Math.round(similarity * 100),
                    });
                }
            }
        }

        return { conflicts, count: conflicts.length };
    } catch (e) {
        logger.error("admin.detectConflicts.error", { error: e.message });
        throw e;
    }
}

/**
 * Simple word-based content similarity (Jaccard index)
 */
function calculateContentSimilarity(content1, content2) {
    if (!content1 || !content2) return 0;

    const words1 = new Set(content1.toLowerCase().split(/\s+/));
    const words2 = new Set(content2.toLowerCase().split(/\s+/));

    const intersection = [...words1].filter(w => words2.has(w)).length;
    const union = new Set([...words1, ...words2]).size;

    return union > 0 ? intersection / union : 0;
}

/**
 * Resolve conflict by keeping newer memory and archiving older
 */
async function resolveConflict(keepMemoryId, archiveMemoryId) {
    await deleteMemory(archiveMemoryId, "conflict_resolution");
    logger.info("admin.resolveConflict", { kept: keepMemoryId, archived: archiveMemoryId });
    return { success: true };
}

// ============================================================================
// GLOBAL KNOWLEDGE PROMOTION
// ============================================================================

/**
 * Promote a memory to global knowledge (remove PII)
 */
async function promoteToGlobal(memoryId) {
    try {
        const db = getDb();
        const memRef = db.collection(ADMIN_CONFIG.MEMORIES_COLLECTION).doc(memoryId);
        const memSnap = await memRef.get();

        if (!memSnap.exists) {
            throw new Error("Memory not found");
        }

        const memData = memSnap.data();

        // Sanitize - remove all PII
        const globalEntry = {
            id: crypto.randomUUID(),
            content: sanitizeContent(memData.content),
            category: memData.category,
            embedding: memData.embedding, // Keep vector for search
            importance: memData.importance,
            sourceCategory: memData.category,
            promotedAt: now(),
            promotedFromId: memoryId, // For audit, not PII
            accessCount: 0,
            // NO userId, workspaceId, or metadata
        };

        await db.collection(ADMIN_CONFIG.GLOBAL_COLLECTION).doc(globalEntry.id).set(globalEntry);

        // Mark original as promoted
        await memRef.update({
            promotedToGlobal: true,
            promotedAt: now(),
        });

        logger.info("admin.promoteToGlobal", {
            originalId: memoryId,
            globalId: globalEntry.id
        });

        return { success: true, globalId: globalEntry.id };
    } catch (e) {
        logger.error("admin.promoteToGlobal.error", { error: e.message });
        throw e;
    }
}

/**
 * Remove PII from content before global promotion
 */
function sanitizeContent(content) {
    if (!content) return "";

    let sanitized = content;

    // Remove email patterns
    sanitized = sanitized.replace(/[\w.-]+@[\w.-]+\.\w+/g, "[EMAIL]");

    // Remove phone patterns
    sanitized = sanitized.replace(/(\+?\d{1,3}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,9}/g, "[PHONE]");

    // Remove URLs with user identifiers
    sanitized = sanitized.replace(/https?:\/\/[^\s]+/g, "[URL]");

    // Remove common name patterns (simplified)
    sanitized = sanitized.replace(/\b(Mr\.|Mrs\.|Ms\.|Dr\.)\s+[A-Z][a-z]+/g, "[NAME]");

    return sanitized;
}

/**
 * List global knowledge entries
 */
async function listGlobalKnowledge(limit = 50) {
    try {
        const db = getDb();
        const snapshot = await db
            .collection(ADMIN_CONFIG.GLOBAL_COLLECTION)
            .orderBy("promotedAt", "desc")
            .limit(limit)
            .get();

        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: data.id,
                content: data.content,
                category: data.category,
                importance: data.importance,
                accessCount: data.accessCount || 0,
                promotedAt: data.promotedAt?.toDate?.() || null,
            };
        });
    } catch (e) {
        logger.error("admin.listGlobalKnowledge.error", { error: e.message });
        throw e;
    }
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    ADMIN_CONFIG,

    // Listing & Stats
    listMemories,
    getMemoryStats,

    // CRUD
    updateMemory,
    deleteMemory,
    bulkDeleteMemories,

    // Pruning
    pruneStaleMemories,
    isMemoryStale,

    // Conflict Detection
    detectConflicts,
    resolveConflict,

    // Global Promotion
    promoteToGlobal,
    listGlobalKnowledge,
    sanitizeContent,
};
