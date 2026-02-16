// backend/functions/modules/ai/debugLearning.js
// Debug endpoint for AI Learning System diagnostics

const { onRequest } = require("firebase-functions/v2/https");
const { getFirestore } = require("firebase-admin/firestore");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { verifyAuth } = require("../shared/authMiddleware");
const { geminiApiKey } = require("./helpers");
const {
    learnFromAnalysis,
    retrieveUserMemories,
    retrieveWorkspacePatterns,
    retrieveGlobalPatterns,
    buildEnhancedContext,
    COLLECTIONS,
    LEARNING_THRESHOLDS
} = require("./memoryService");

const db = getFirestore();

/**
 * Debug endpoint to diagnose AI Learning System
 * Returns comprehensive status of all learning components
 */
exports.debugLearningSystem = onRequest({
    timeoutSeconds: 60,
    memory: "512MiB",
    secrets: [geminiApiKey],
    cors: true
}, async (req, res) => {
    if (setCors(req, res)) return;

    const requestId = `debug_${Date.now()}`;
    const startTime = Date.now();

    try {
        // 1. Verify Auth
        const user = await verifyAuth(req);
        const userId = user.uid;
        const workspaceId = req.body?.workspaceId || user.workspaceId || null;

        logger.info("debug.learning.start", { requestId, userId, workspaceId });

        const apiKey = geminiApiKey.value();
        const diagnostics = {
            requestId,
            timestamp: new Date().toISOString(),
            userId,
            workspaceId,
            config: {},
            collections: {},
            tests: {},
            recommendations: []
        };

        // ═══════════════════════════════════════════════════════════════
        // 2. CONFIG CHECK
        // ═══════════════════════════════════════════════════════════════
        diagnostics.config = {
            apiKeyPresent: !!apiKey,
            apiKeyLength: apiKey ? apiKey.length : 0,
            thresholds: LEARNING_THRESHOLDS,
            collections: COLLECTIONS
        };

        // ═══════════════════════════════════════════════════════════════
        // 3. COLLECTION STATS
        // ═══════════════════════════════════════════════════════════════

        // User Memories
        try {
            const userMemoriesSnap = await db.collection(COLLECTIONS.USER_MEMORIES)
                .where("userId", "==", userId)
                .orderBy("createdAt", "desc")
                .limit(100)
                .get();

            const userMemories = userMemoriesSnap.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                createdAt: doc.data().createdAt?.toDate?.()?.toISOString() || null
            }));

            // Group by actionType
            const byActionType = {};
            userMemories.forEach(m => {
                const type = m.actionType || 'unknown';
                if (!byActionType[type]) byActionType[type] = [];
                byActionType[type].push(m);
            });

            // Group by source
            const bySource = {};
            userMemories.forEach(m => {
                const source = m.source || 'manual';
                if (!bySource[source]) bySource[source] = 0;
                bySource[source]++;
            });

            diagnostics.collections.userMemories = {
                total: userMemoriesSnap.size,
                byActionType: Object.fromEntries(
                    Object.entries(byActionType).map(([k, v]) => [k, v.length])
                ),
                bySource,
                recentSamples: userMemories.slice(0, 5).map(m => ({
                    id: m.id,
                    actionType: m.actionType,
                    type: m.type,
                    source: m.source,
                    score: m.pattern?.score || m.successRate,
                    summary: m.pattern?.summary?.substring(0, 100) || 'No summary',
                    createdAt: m.createdAt
                }))
            };
        } catch (err) {
            diagnostics.collections.userMemories = {
                error: err.message,
                total: 0
            };
        }

        // Workspace Patterns
        if (workspaceId) {
            try {
                const wsSnap = await db.collection(COLLECTIONS.WORKSPACE_MEMORIES)
                    .where("workspaceId", "==", workspaceId)
                    .limit(50)
                    .get();

                diagnostics.collections.workspacePatterns = {
                    total: wsSnap.size,
                    samples: wsSnap.docs.slice(0, 3).map(doc => ({
                        id: doc.id,
                        patternType: doc.data().patternType,
                        pattern: doc.data().pattern?.substring(0, 100)
                    }))
                };
            } catch (err) {
                diagnostics.collections.workspacePatterns = {
                    error: err.message,
                    total: 0
                };
            }
        } else {
            diagnostics.collections.workspacePatterns = {
                skipped: true,
                reason: "No workspaceId provided"
            };
        }

        // Global Patterns
        try {
            const globalSnap = await db.collection(COLLECTIONS.GLOBAL_PATTERNS)
                .limit(20)
                .get();

            diagnostics.collections.globalPatterns = {
                total: globalSnap.size,
                samples: globalSnap.docs.slice(0, 3).map(doc => ({
                    id: doc.id,
                    actionType: doc.data().actionType,
                    sourceCount: doc.data().sourceCount,
                    summary: doc.data().pattern?.summary?.substring(0, 100)
                }))
            };
        } catch (err) {
            diagnostics.collections.globalPatterns = {
                error: err.message,
                total: 0
            };
        }

        // Experiments
        try {
            const expSnap = await db.collection(COLLECTIONS.EXPERIMENTS)
                .where("userId", "==", userId)
                .limit(20)
                .get();

            diagnostics.collections.experiments = {
                total: expSnap.size,
                byStatus: {}
            };

            expSnap.docs.forEach(doc => {
                const status = doc.data().status || 'unknown';
                diagnostics.collections.experiments.byStatus[status] =
                    (diagnostics.collections.experiments.byStatus[status] || 0) + 1;
            });
        } catch (err) {
            diagnostics.collections.experiments = {
                error: err.message,
                total: 0
            };
        }

        // ═══════════════════════════════════════════════════════════════
        // 4. FUNCTIONAL TESTS
        // ═══════════════════════════════════════════════════════════════

        // Test A: Embedding Generation
        diagnostics.tests.embedding = { status: 'pending' };
        try {
            const testText = "Test embedding for learning system diagnostics";
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${apiKey}`;

            const embeddingStart = Date.now();
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: "models/gemini-embedding-001",
                    content: { parts: [{ text: testText }] }
                })
            });

            if (response.ok) {
                const data = await response.json();
                diagnostics.tests.embedding = {
                    status: 'success',
                    dimensions: data.embedding?.values?.length || 0,
                    latencyMs: Date.now() - embeddingStart
                };
            } else {
                const errorData = await response.json().catch(() => ({}));
                diagnostics.tests.embedding = {
                    status: 'failed',
                    httpStatus: response.status,
                    error: errorData.error?.message || 'Unknown error'
                };
            }
        } catch (err) {
            diagnostics.tests.embedding = {
                status: 'error',
                error: err.message
            };
        }

        // Test B: Memory Retrieval
        diagnostics.tests.memoryRetrieval = { status: 'pending' };
        try {
            const retrievalStart = Date.now();
            const memories = await retrieveUserMemories({
                apiKey,
                userId,
                query: "test query for performance analysis",
                actionType: null,
                limit: 5
            });

            diagnostics.tests.memoryRetrieval = {
                status: 'success',
                memoriesFound: memories.length,
                latencyMs: Date.now() - retrievalStart,
                topRelevance: memories[0]?.relevanceScore?.toFixed(3) || null
            };
        } catch (err) {
            diagnostics.tests.memoryRetrieval = {
                status: 'error',
                error: err.message
            };
        }

        // Test C: Context Building
        diagnostics.tests.contextBuilding = { status: 'pending' };
        try {
            const contextStart = Date.now();
            const context = await buildEnhancedContext({
                apiKey,
                userId,
                workspaceId,
                query: "CSV analysis test",
                actionType: 'csv',
                language: 'en'
            });

            diagnostics.tests.contextBuilding = {
                status: 'success',
                contextLength: context.contextString?.length || 0,
                memoriesUsed: context.memoriesUsed?.length || 0,
                latencyMs: Date.now() - contextStart,
                preview: context.contextString?.substring(0, 200) || 'Empty context'
            };
        } catch (err) {
            diagnostics.tests.contextBuilding = {
                status: 'error',
                error: err.message
            };
        }

        // Test D: Mock Learning (Dry Run)
        diagnostics.tests.mockLearning = { status: 'pending' };
        if (req.body?.runMockLearning === true) {
            try {
                const mockAnalysisResult = {
                    integrated_score: 85,
                    executive_verdict: {
                        headline: "DEBUG TEST: Mock Analysis",
                        summary: "This is a test learning entry created by the debug endpoint."
                    },
                    deepInsights: [
                        {
                            title: "Debug Test Insight",
                            insightType: "DRIVER",
                            observation: "This is a mock observation for testing.",
                            conclusion: "Learning system is functional.",
                            recommendation: "Continue monitoring."
                        }
                    ],
                    key_metrics: {
                        spend: "100.00",
                        roas: "2.50",
                        cpa: "10.00"
                    }
                };

                const learningStart = Date.now();
                const learningResult = await learnFromAnalysis({
                    apiKey,
                    userId,
                    workspaceId,
                    analysisType: 'debug_test',
                    analysisResult: mockAnalysisResult,
                    inputContext: {
                        name: 'Debug Test Analysis',
                        source: 'debug_endpoint'
                    },
                    score: 85
                });

                diagnostics.tests.mockLearning = {
                    status: 'success',
                    learnedPatterns: learningResult?.learned || 0,
                    errors: learningResult?.errors,
                    latencyMs: Date.now() - learningStart
                };
            } catch (err) {
                diagnostics.tests.mockLearning = {
                    status: 'error',
                    error: err.message
                };
            }
        } else {
            diagnostics.tests.mockLearning = {
                status: 'skipped',
                reason: 'Set runMockLearning: true in request body to test'
            };
        }

        // ═══════════════════════════════════════════════════════════════
        // 5. RECOMMENDATIONS
        // ═══════════════════════════════════════════════════════════════

        // Check for issues and add recommendations
        if (diagnostics.collections.userMemories.total === 0) {
            diagnostics.recommendations.push({
                severity: 'warning',
                issue: 'No user memories found',
                suggestion: 'Run an analysis with score >= 70 to trigger automatic learning, or use the FeedbackWrapper to submit manual feedback.'
            });
        }

        if (diagnostics.tests.embedding.status !== 'success') {
            diagnostics.recommendations.push({
                severity: 'critical',
                issue: 'Embedding generation failed',
                suggestion: 'Check Gemini API key and quota. Embeddings are required for semantic memory retrieval.'
            });
        }

        if (diagnostics.tests.contextBuilding.memoriesUsed === 0 &&
            diagnostics.collections.userMemories.total > 0) {
            diagnostics.recommendations.push({
                severity: 'warning',
                issue: 'Memories exist but none retrieved for context',
                suggestion: 'Check embedding similarity. Memories may not be semantically relevant to test query.'
            });
        }

        const automaticMemories = diagnostics.collections.userMemories.bySource?.automatic || 0;
        if (diagnostics.collections.userMemories.total > 0 && automaticMemories === 0) {
            diagnostics.recommendations.push({
                severity: 'info',
                issue: 'No automatic learning entries',
                suggestion: 'Automatic learning triggers when analysis score >= 70. Check if your analyses are scoring high enough.'
            });
        }

        // ═══════════════════════════════════════════════════════════════
        // 6. FINAL RESPONSE
        // ═══════════════════════════════════════════════════════════════

        diagnostics.summary = {
            healthScore: calculateHealthScore(diagnostics),
            totalLatencyMs: Date.now() - startTime,
            testsRun: Object.keys(diagnostics.tests).length,
            testsPassed: Object.values(diagnostics.tests).filter(t => t.status === 'success').length,
            recommendationsCount: diagnostics.recommendations.length
        };

        logger.info("debug.learning.complete", {
            requestId,
            healthScore: diagnostics.summary.healthScore,
            totalMemories: diagnostics.collections.userMemories.total
        });

        return res.status(200).json(diagnostics);

    } catch (err) {
        logger.error("debug.learning.error", {
            requestId,
            error: err.message,
            stack: err.stack
        });

        return res.status(500).json({
            error: err.message,
            requestId
        });
    }
});

/**
 * Calculate overall health score (0-100)
 */
function calculateHealthScore(diagnostics) {
    let score = 100;

    // Embedding test
    if (diagnostics.tests.embedding?.status !== 'success') score -= 30;

    // Memory retrieval
    if (diagnostics.tests.memoryRetrieval?.status !== 'success') score -= 20;

    // Context building
    if (diagnostics.tests.contextBuilding?.status !== 'success') score -= 20;

    // Has memories
    if (diagnostics.collections.userMemories?.total === 0) score -= 15;

    // Has automatic learning
    if ((diagnostics.collections.userMemories?.bySource?.automatic || 0) === 0) score -= 10;

    // Critical recommendations
    const criticalCount = diagnostics.recommendations?.filter(r => r.severity === 'critical').length || 0;
    score -= criticalCount * 15;

    return Math.max(0, Math.min(100, score));
}

/**
 * Cleanup debug/test memories (optional utility)
 */
exports.cleanupDebugMemories = onRequest({
    timeoutSeconds: 30,
    secrets: [geminiApiKey],
    cors: true
}, async (req, res) => {
    if (setCors(req, res)) return;

    try {
        const user = await verifyAuth(req);

        // Delete debug_test memories
        const snapshot = await db.collection(COLLECTIONS.USER_MEMORIES)
            .where("userId", "==", user.uid)
            .where("actionType", "==", "debug_test")
            .get();

        const batch = db.batch();
        snapshot.docs.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        return res.status(200).json({
            success: true,
            deleted: snapshot.size
        });

    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});
