// backend/functions/modules/admin/knowledgeAdminEndpoints.js
// Admin API endpoints for knowledge curation

const { onRequest, onSchedule } = require("firebase-functions/v2/https");
const { onSchedule: scheduleFn } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");

const { setCors } = require("../shared/cors");
const { verifyAuth, handleAuthError } = require("../shared/authMiddleware");
const { getDb } = require("../shared/firestore");
const {
    listMemories,
    getMemoryStats,
    updateMemory,
    deleteMemory,
    bulkDeleteMemories,
    pruneStaleMemories,
    detectConflicts,
    resolveConflict,
    promoteToGlobal,
    listGlobalKnowledge,
} = require("./knowledgeAdminService");

// ============================================================================
// ADMIN VERIFICATION
// ============================================================================

/**
 * Verify user is an admin
 */
async function verifyAdmin(uid) {
    const db = getDb();
    const userDoc = await db.doc(`users/${uid}`).get();

    if (!userDoc.exists) {
        const err = new Error("User not found");
        err.statusCode = 404;
        throw err;
    }

    const userData = userDoc.data();
    if (userData.role !== "admin" && userData.role !== "super_admin") {
        const err = new Error("Admin access required");
        err.statusCode = 403;
        throw err;
    }

    return userData;
}

// ============================================================================
// ENDPOINTS
// ============================================================================

/**
 * List memories with filters (Admin only)
 */
const adminListMemories = onRequest(
    { timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const params = {
                userId: req.query.userId || null,
                category: req.query.category || null,
                minImportance: parseFloat(req.query.minImportance) || 0,
                staleOnly: req.query.staleOnly === "true",
                limit: parseInt(req.query.limit) || 50,
                offset: parseInt(req.query.offset) || 0,
            };

            const result = await listMemories(params);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminListMemories.error", { error: e.message });
            return res.status(500).json({ error: "Failed to list memories" });
        }
    }
);

/**
 * Get memory statistics (Admin only)
 */
const adminGetStats = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const stats = await getMemoryStats();
            return res.status(200).json(stats);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminGetStats.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get stats" });
        }
    }
);

/**
 * Update a memory (Admin only)
 */
const adminUpdateMemory = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "PUT") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const { memoryId, updates } = req.body || {};
            if (!memoryId || !updates) {
                return res.status(400).json({ error: "memoryId and updates required" });
            }

            const result = await updateMemory(memoryId, updates);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminUpdateMemory.error", { error: e.message });
            return res.status(500).json({ error: "Failed to update memory" });
        }
    }
);

/**
 * Delete memories (Admin only)
 */
const adminDeleteMemories = onRequest(
    { timeoutSeconds: 60, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "DELETE") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const { memoryIds, reason } = req.body || {};

            if (!memoryIds || !Array.isArray(memoryIds)) {
                return res.status(400).json({ error: "memoryIds array required" });
            }

            if (memoryIds.length === 1) {
                await deleteMemory(memoryIds[0], reason);
                return res.status(200).json({ deleted: 1 });
            }

            const result = await bulkDeleteMemories(memoryIds, reason);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminDeleteMemories.error", { error: e.message });
            return res.status(500).json({ error: "Failed to delete memories" });
        }
    }
);

/**
 * Detect conflicts for a user (Admin only)
 */
const adminDetectConflicts = onRequest(
    { timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const targetUserId = req.query.userId;
            if (!targetUserId) {
                return res.status(400).json({ error: "userId required" });
            }

            const result = await detectConflicts(targetUserId);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminDetectConflicts.error", { error: e.message });
            return res.status(500).json({ error: "Failed to detect conflicts" });
        }
    }
);

/**
 * Resolve a conflict (Admin only)
 */
const adminResolveConflict = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const { keepMemoryId, archiveMemoryId } = req.body || {};
            if (!keepMemoryId || !archiveMemoryId) {
                return res.status(400).json({ error: "keepMemoryId and archiveMemoryId required" });
            }

            const result = await resolveConflict(keepMemoryId, archiveMemoryId);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminResolveConflict.error", { error: e.message });
            return res.status(500).json({ error: "Failed to resolve conflict" });
        }
    }
);

/**
 * Promote memory to global knowledge (Admin only)
 */
const adminPromoteToGlobal = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const { memoryId } = req.body || {};
            if (!memoryId) {
                return res.status(400).json({ error: "memoryId required" });
            }

            const result = await promoteToGlobal(memoryId);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminPromoteToGlobal.error", { error: e.message });
            return res.status(500).json({ error: "Failed to promote to global" });
        }
    }
);

/**
 * List global knowledge (Admin only)
 */
const adminListGlobalKnowledge = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const limit = parseInt(req.query.limit) || 50;
            const result = await listGlobalKnowledge(limit);
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminListGlobalKnowledge.error", { error: e.message });
            return res.status(500).json({ error: "Failed to list global knowledge" });
        }
    }
);

/**
 * Manual prune trigger (Admin only)
 */
const adminTriggerPrune = onRequest(
    { timeoutSeconds: 300, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            await verifyAdmin(uid);

            const result = await pruneStaleMemories();
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("adminTriggerPrune.error", { error: e.message });
            return res.status(500).json({ error: "Failed to prune memories" });
        }
    }
);

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    adminListMemories,
    adminGetStats,
    adminUpdateMemory,
    adminDeleteMemories,
    adminDetectConflicts,
    adminResolveConflict,
    adminPromoteToGlobal,
    adminListGlobalKnowledge,
    adminTriggerPrune,
};
