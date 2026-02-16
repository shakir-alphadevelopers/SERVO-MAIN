// backend/functions/modules/ai/learningEndpoints.js
// Enhanced API endpoints for AI Learning with 3-level architecture

const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");

const { setCors } = require("../shared/cors");
const { verifyAuth, handleAuthError } = require("../shared/authMiddleware");
const { geminiApiKey } = require("./helpers");
const {
    storeUserCorrection,
    retrieveUserMemories,
    storeWorkspacePattern,
    retrieveWorkspacePatterns,
    aggregateGlobalPatterns,
    retrieveGlobalPatterns,
    startExperiment,
    completeExperiment,
    buildEnhancedContext,

    // Missing functions from memoryService
    deleteUserMemory,
    voteWorkspacePattern,
    deleteWorkspacePattern,
    learnFromUserAction,
    saveAnalysisMemory
} = require("./memoryService.js");

/**
 * ═══════════════════════════════════════════════════════════════
 * USER-LEVEL ENDPOINTS
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Submit a correction - AI learns from user's edit
 * POST /submitCorrection
 */
const submitCorrection = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            logger.info("submitCorrection.auth_success", { uid });

            const {
                originalOutput,
                correction,
                context,
                actionType = 'general',
                scope = 'user',
                workspaceId
            } = req.body || {};

            logger.info("submitCorrection.payload", {
                hasOriginal: !!originalOutput,
                originalLength: originalOutput?.length,
                correction: correction?.substring(0, 50),
                actionType
            });

            if (!originalOutput) {
                return res.status(400).json({ error: "originalOutput is required" });
            }

            const finalCorrection = correction || "User disliked this result (General Feedback)";

            const apiKey = geminiApiKey.value();
            if (!apiKey) {
                logger.error("submitCorrection.no_api_key");
                return res.status(500).json({ error: "Missing GEMINI_API_KEY" });
            }

            logger.info("submitCorrection.calling_store");

            const memoryId = await storeUserCorrection({
                apiKey,
                userId: uid,
                originalOutput,
                correction: finalCorrection,
                context: context || '',
                actionType,
                scope,
                workspaceId
            });

            logger.info("submitCorrection.success", { memoryId });

            return res.status(200).json({
                success: true,
                memoryId,
                message: "Thanks! I'll remember this preference."
            });
        } catch (e) {
            logger.error("submitCorrection.error", {
                message: e.message,
                stack: e.stack,
                code: e.code,
                statusCode: e.statusCode
            });

            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            return res.status(500).json({
                error: "Failed to store correction",
                details: e.message
            });
        }
    }
);

/**
 * Track user action for learning (download, save, etc.)
 * POST /trackUserAction
 */
const trackUserAction = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const apiKey = geminiApiKey.value();

            const { workspaceId, actionType, contentType, contentData, promptUsed } = req.body || {};

            if (!actionType) {
                return res.status(400).json({ error: "actionType is required" });
            }

            const memoryId = await learnFromUserAction({
                apiKey,
                userId: uid,
                workspaceId,
                actionType,
                contentType,
                contentData,
                promptUsed
            });

            return res.status(200).json({ success: true, memoryId });
        } catch (e) {
            logger.error("trackUserAction.error", { error: e.message });
            return res.status(500).json({ error: "Failed to track action" });
        }
    }
);

/**
 * Get user's learning history
 * GET /getUserMemories
 */
const getUserMemories = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);

            const apiKey = geminiApiKey.value();
            const query = req.query.query || '';
            const actionType = req.query.actionType;
            const limit = parseInt(req.query.limit) || 10;

            const memories = await retrieveUserMemories({
                apiKey,
                userId: uid,
                query,
                actionType,
                limit
            });

            return res.status(200).json({
                memories,
                count: memories.length
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("getUserMemories.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get memories" });
        }
    }
);

/**
 * Delete a user memory
 * DELETE /deleteUserMemory
 */
const deleteUserMemoryEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "DELETE") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);

            // Extract memoryId from path if using Express-style routing, but here we might need a query param or body
            // Since we use basic onRequest, path params aren't automatically parsed like Express.
            // Let's assume the ID is passed as a query param or part of the path if rewritten.
            // For simplicity with basic onRequest, we'll check query param "id" or the last part of path.

            const pathParts = req.path.split('/');
            const memoryId = pathParts[pathParts.length - 1]; // /deleteUserMemory/123 -> 123

            if (!memoryId) {
                return res.status(400).json({ error: "Missing memory ID" });
            }

            await deleteUserMemory({ userId: uid, memoryId });

            return res.status(200).json({ success: true });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("deleteUserMemory.error", { error: e.message });
            return res.status(500).json({ error: "Failed to delete memory" });
        }
    }
);

/**
 * ═══════════════════════════════════════════════════════════════
 * WORKSPACE-LEVEL ENDPOINTS
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Add workspace pattern (brand voice, guidelines)
 * POST /addWorkspacePattern
 */
const addWorkspacePattern = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);

            const {
                workspaceId,
                patternType, // 'brand_voice', 'content_guidelines', etc.
                pattern,
                context = '',
                examples = []
            } = req.body || {};

            if (!workspaceId || !patternType || !pattern) {
                return res.status(400).json({
                    error: "workspaceId, patternType, and pattern are required"
                });
            }

            // TODO: Verify user has access to workspace

            const apiKey = geminiApiKey.value();
            if (!apiKey) {
                return res.status(500).json({ error: "Missing GEMINI_API_KEY" });
            }

            const memoryId = await storeWorkspacePattern({
                apiKey,
                workspaceId,
                contributorId: uid,
                patternType,
                pattern,
                context,
                examples
            });

            logger.info("workspace_pattern.added", {
                workspaceId,
                memoryId,
                patternType,
                contributorId: uid
            });

            return res.status(200).json({
                success: true,
                memoryId,
                message: "Pattern added to workspace knowledge."
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("addWorkspacePattern.error", { error: e.message });
            return res.status(500).json({ error: "Failed to add pattern" });
        }
    }
);

/**
 * Get workspace patterns
 * GET /getWorkspacePatterns
 */
const getWorkspacePatterns = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);

            const workspaceId = req.query.workspaceId;
            if (!workspaceId) {
                return res.status(400).json({ error: "workspaceId is required" });
            }

            // TODO: Verify user has access to workspace

            const apiKey = geminiApiKey.value();
            const query = req.query.query || '';
            const patternType = req.query.patternType;
            const limit = parseInt(req.query.limit) || 10;

            const patterns = await retrieveWorkspacePatterns({
                apiKey,
                workspaceId,
                query,
                patternType,
                limit
            });

            return res.status(200).json({
                patterns,
                count: patterns.length
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("getWorkspacePatterns.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get patterns" });
        }
    }
);

/**
 * Vote on a workspace pattern
 * POST /voteWorkspacePattern
 */
const voteWorkspacePatternEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const { patternId, vote, workspaceId } = req.body || {};

            if (!patternId || !workspaceId || !['up', 'down'].includes(vote)) {
                return res.status(400).json({ error: "patternId, workspaceId, and valid vote required" });
            }

            const result = await voteWorkspacePattern({ workspaceId, patternId, vote });
            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("voteWorkspacePattern.error", { error: e.message });
            return res.status(500).json({ error: "Failed to vote" });
        }
    }
);

/**
 * Delete a workspace pattern
 * DELETE /deleteWorkspacePattern
 */
const deleteWorkspacePatternEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "DELETE") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const { workspaceId } = req.body || {};
            const pathParts = req.path.split('/');
            const patternId = pathParts[pathParts.length - 1];

            if (!patternId || !workspaceId) return res.status(400).json({ error: "Missing pattern ID or workspaceId" });

            await deleteWorkspacePattern({ workspaceId, patternId });
            return res.status(200).json({ success: true });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("deleteWorkspacePattern.error", { error: e.message });
            return res.status(500).json({ error: "Failed to delete pattern" });
        }
    }
);

/**
 * ═══════════════════════════════════════════════════════════════
 * GLOBAL INSIGHTS ENDPOINTS
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Get global best practices (read-only for users)
 * GET /getGlobalInsights
 */
const getGlobalInsights = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

        try {
            await verifyAuth(req); // Just verify they're authenticated

            const apiKey = geminiApiKey.value();
            const query = req.query.query || '';
            const actionType = req.query.actionType;
            const limit = parseInt(req.query.limit) || 5;

            const patterns = await retrieveGlobalPatterns({
                apiKey,
                query,
                actionType,
                limit
            });

            return res.status(200).json({
                insights: patterns.map(p => ({
                    id: p.id,
                    summary: p.pattern.summary,
                    details: p.pattern.details,
                    applicability: p.pattern.applicability,
                    confidence: p.avgSuccessRate,
                    evidenceCount: p.sourceCount
                })),
                count: patterns.length
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("getGlobalInsights.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get insights" });
        }
    }
);

/**
 * Scheduled job to aggregate global patterns (runs daily)
 */
const aggregateGlobalPatternsJob = onSchedule(
    {
        schedule: "0 2 * * *", // 2 AM daily
        secrets: [geminiApiKey],
        timeoutSeconds: 300,
        memory: "1GiB"
    },
    async (event) => {
        const apiKey = geminiApiKey.value();
        if (!apiKey) {
            logger.error("aggregateGlobalPatterns.error", { error: "Missing API key" });
            return;
        }

        try {
            await aggregateGlobalPatterns(apiKey);
            logger.info("aggregateGlobalPatterns.success");
        } catch (e) {
            logger.error("aggregateGlobalPatterns.error", { error: e.message });
        }
    }
);

/**
 * ═══════════════════════════════════════════════════════════════
 * EXPERIMENT TRACKING ENDPOINTS
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Get active experiments
 * POST /getExperiments
 */
const getExperimentsEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const { workspaceId, status } = req.body || {};

            const experiments = await retrieveExperiments({
                userId: uid,
                workspaceId,
                status
            });

            return res.status(200).json({ experiments });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("getExperiments.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get experiments" });
        }
    }
);

/**
 * Start tracking an action/experiment
 * POST /startExperiment
 */
const startExperimentEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);

            const {
                workspaceId,
                actionType,
                action,
                metricsBefore,
                memoriesUsed = []
            } = req.body || {};

            if (!actionType || !action || !metricsBefore) {
                return res.status(400).json({
                    error: "actionType, action, and metricsBefore are required"
                });
            }

            const experimentId = await startExperiment({
                userId: uid,
                workspaceId,
                actionType,
                action,
                metricsBefore,
                memoriesUsed
            });

            return res.status(200).json({
                success: true,
                experimentId,
                message: "Experiment tracking started"
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("startExperiment.error", { error: e.message });
            return res.status(500).json({ error: "Failed to start experiment" });
        }
    }
);

/**
 * Complete experiment with results
 * POST /completeExperiment
 */
const completeExperimentEndpoint = onRequest(
    { timeoutSeconds: 30, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            await verifyAuth(req);

            const { experimentId, metricsAfter, outcome } = req.body || {};

            if (!experimentId || !metricsAfter || !outcome) {
                return res.status(400).json({
                    error: "experimentId, metricsAfter, and outcome are required"
                });
            }

            if (!['success', 'neutral', 'failure'].includes(outcome)) {
                return res.status(400).json({
                    error: "outcome must be 'success', 'neutral', or 'failure'"
                });
            }

            const result = await completeExperiment({
                experimentId,
                metricsAfter,
                outcome
            });

            return res.status(200).json({
                success: true,
                ...result,
                message: "Experiment completed, learnings applied"
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("completeExperiment.error", { error: e.message });
            return res.status(500).json({ error: "Failed to complete experiment" });
        }
    }
);

/**
 * Save consolidated analysis memory
 * POST /saveAnalysisMemory
 */
const saveAnalysisMemoryEndpoint = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const apiKey = geminiApiKey.value();

            const {
                workspaceId,
                scope = 'user',
                analysisType,
                fileName,
                consolidatedInsights,
                keyMetrics,
                score
            } = req.body || {};

            if (!analysisType || !consolidatedInsights) {
                return res.status(400).json({ error: "analysisType and consolidatedInsights are required" });
            }

            const memoryId = await saveAnalysisMemory({
                apiKey,
                userId: uid,
                workspaceId,
                scope,
                analysisType,
                fileName,
                consolidatedInsights,
                keyMetrics,
                score
            });

            return res.status(200).json({
                success: true,
                memoryId,
                message: "Analysis memory saved successfully"
            });
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("saveAnalysisMemory.error", { error: e.message });
            return res.status(500).json({ error: "Failed to save memory" });
        }
    }
);

/**
 * ═══════════════════════════════════════════════════════════════
 * CONTEXT INJECTION (Internal use by other endpoints)
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Get combined context from all memory levels
 * This is called internally by generation endpoints
 */
async function getEnhancedContext(params) {
    const { apiKey, userId, workspaceId, query, actionType, language } = params;

    try {
        const result = await buildEnhancedContext({
            apiKey,
            userId,
            workspaceId,
            query,
            actionType,
            language
        });

        return result;
    } catch (e) {
        logger.warn("getEnhancedContext.error", { error: e.message });
        return { contextString: '', memoriesUsed: [] };
    }
}

/**
 * Endpoint to preview context generation
 * POST /getGenerationContext
 */
const getGenerationContextEndpoint = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 60, memory: "256MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        try {
            const { uid } = await verifyAuth(req);
            const apiKey = geminiApiKey.value();

            const { workspaceId, query, actionType, language } = req.body || {};

            const result = await getEnhancedContext({
                apiKey,
                userId: uid,
                workspaceId,
                query,
                actionType,
                language
            });

            return res.status(200).json(result);
        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) return handleAuthError(e, res);
            logger.error("getGenerationContext.error", { error: e.message });
            return res.status(500).json({ error: "Failed to get context" });
        }
    }
);

module.exports = {
    // User level
    submitCorrection,
    trackUserAction,
    getUserMemories,
    deleteUserMemory: deleteUserMemoryEndpoint,

    // Workspace level
    addWorkspacePattern,
    getWorkspacePatterns,
    voteWorkspacePattern: voteWorkspacePatternEndpoint,
    deleteWorkspacePattern: deleteWorkspacePatternEndpoint,

    // Global level
    getGlobalInsights,
    aggregateGlobalPatternsJob,

    // Experiments
    getExperiments: getExperimentsEndpoint,
    startExperiment: startExperimentEndpoint,
    completeExperiment: completeExperimentEndpoint,
    saveAnalysisMemory: saveAnalysisMemoryEndpoint,

    // Internal
    getEnhancedContext,
    getGenerationContext: getGenerationContextEndpoint
};