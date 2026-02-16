// backend/functions/modules/ai/memoryService.js
// Enhanced AI Learning Service with 3-level memory architecture (Hierarchical 2.0)
// CORRECTED VERSION - Proper Firestore structure implementation

const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const logger = require("firebase-functions/logger");

// Use REST API directly, need fetch
const fetch = globalThis.fetch || ((...args) => import('node-fetch').then(m => m.default(...args)));

const db = getFirestore();

// Collection keys for internal reference
const COLLECTIONS = {
    USER_MEMORIES: "memories",      // Subcollection name
    WORKSPACE_MEMORIES: "memories", // Subcollection name
    GLOBAL_MEMORIES: "memories",    // Subcollection in ai_memories/global/
    EXPERIMENTS: "ai_experiments",  // Root collection
    FEEDBACK: "ai_feedback"         // Root collection
};

/**
 * Learning weight multipliers based on score confidence
 */
const LEARNING_WEIGHTS = {
    critical: 2.0,   // Score >= 95 - exceptional results
    high: 1.5,       // Score >= 85 - very good
    medium: 1.0,     // Score >= 70 - standard
    low: 0.5,        // Score < 70 - weak signal
};

/**
 * Minimum thresholds for automatic learning
 */
const LEARNING_THRESHOLDS = {
    AUTO_LEARN_MIN_SCORE: 70,
    HIGH_CONFIDENCE_SCORE: 85,
    MIN_PATTERNS_FOR_AGGREGATION: 3,
    SIMILARITY_THRESHOLD: 0.80,
};

/**
 * HELPER: Get correct memory collection based on scope
 * Hierarchical Structure:
 * - User: ai_memories/users/{userId}/memories/{memoryId}
 * - Workspace: ai_memories/workspaces/{workspaceId}/memories/{memoryId}
 * - Global: ai_memories/global/memories/{memoryId}
 */
function getMemoryCollection(scope, userId, workspaceId) {
    if (scope === 'workspace' && workspaceId) {
        return db.collection('ai_memories')
            .doc('workspaces')
            .collection(workspaceId)
            .doc('data')
            .collection('memories');
    }
    if (scope === 'global') {
        return db.collection('ai_memories')
            .doc('global')
            .collection('memories');
    }
    // Default to user scope
    if (userId) {
        return db.collection('ai_memories')
            .doc('users')
            .collection(userId)
            .doc('data')
            .collection('memories');
    }
    throw new Error(`Invalid memory scope or missing ID: scope=${scope}, userId=${userId}, workspaceId=${workspaceId}`);
}

/**
 * Parse learning weight from context string
 */
function parseLearningWeight(context) {
    const match = context?.match(/\[weight:(\w+)\]/);
    if (match) {
        return LEARNING_WEIGHTS[match[1]] || LEARNING_WEIGHTS.medium;
    }
    return LEARNING_WEIGHTS.medium;
}

/**
 * ═══════════════════════════════════════════════════════════════
 * AUTOMATIC LEARNING - Learn from user behavior without explicit feedback
 * ═══════════════════════════════════════════════════════════════
 */

/**
 * Universal learning hook - call after ANY successful analysis
 */
async function learnFromAnalysis(params) {
    const {
        apiKey,
        userId,
        workspaceId,
        analysisType,
        analysisResult,
        inputContext,
        score
    } = params;

    const logContext = {
        userId,
        workspaceId,
        analysisType,
        score,
        hasResult: !!analysisResult
    };

    if (!analysisResult) {
        logger.warn("learning.skipped.no_result", logContext);
        return { learned: 0, reason: "no_analysis_result" };
    }

    if (!userId) {
        logger.warn("learning.skipped.no_user", logContext);
        return { learned: 0, reason: "no_user_id" };
    }

    if (!apiKey) {
        logger.warn("learning.skipped.no_api_key", logContext);
        return { learned: 0, reason: "no_api_key" };
    }

    logger.info("learning.start", logContext);

    let learnedCount = 0;
    const errors = [];

    // 1. Auto-learn from high scores
    if (score && score >= LEARNING_THRESHOLDS.AUTO_LEARN_MIN_SCORE) {
        try {
            const memoryId = await learnFromHighScoreAnalysis({
                apiKey,
                userId,
                workspaceId,
                analysisResult,
                imageContext: { analysisType, ...inputContext },
                score,
                actionType: analysisType
            });

            if (memoryId) {
                learnedCount++;
                logger.info("learning.high_score.success", {
                    userId,
                    score,
                    memoryId,
                    analysisType
                });
            }
        } catch (err) {
            errors.push({ stage: "high_score", error: err.message });
            logger.error("learning.high_score.failed", {
                userId,
                error: err.message
            });
        }
    }

    // 2. Extract patterns from analysis insights
    try {
        const patterns = extractAnalysisPatterns(analysisResult, analysisType);

        if (patterns.length > 0) {
            for (const pattern of patterns) {
                try {
                    await storeUserCorrection({
                        apiKey,
                        userId,
                        workspaceId,
                        originalOutput: pattern.finding,
                        correction: pattern.insight,
                        context: `${analysisType}: ${inputContext?.name || 'analysis'} [weight:${score >= 85 ? 'high' : 'medium'}]`,
                        actionType: analysisType,
                        scope: 'user'
                    });
                    learnedCount++;
                } catch (patternErr) {
                    errors.push({ stage: "pattern_store", error: patternErr.message });
                }
            }
        }
    } catch (err) {
        errors.push({ stage: "pattern_extraction", error: err.message });
        logger.error("learning.patterns.failed", {
            userId,
            error: err.message
        });
    }

    logger.info("learning.complete", {
        userId,
        analysisType,
        score,
        learnedCount,
        errors: errors.length > 0 ? errors : undefined
    });

    return {
        learned: learnedCount,
        errors: errors.length > 0 ? errors : undefined
    };
}

async function learnFromHighScoreAnalysis(params) {
    const {
        apiKey,
        userId,
        workspaceId,
        analysisResult,
        imageContext,
        score,
        actionType
    } = params;

    if (!score || score < LEARNING_THRESHOLDS.AUTO_LEARN_MIN_SCORE) {
        return null;
    }

    let weight = LEARNING_WEIGHTS.medium;
    if (score >= 95) weight = LEARNING_WEIGHTS.critical;
    else if (score >= 85) weight = LEARNING_WEIGHTS.high;

    const whatWorks = [];

    // Try pillars (creative analysis)
    if (analysisResult.pillars) {
        Object.entries(analysisResult.pillars)
            .filter(([_, data]) => data && data.score >= 75)
            .forEach(([pillar, data]) => {
                whatWorks.push(`${pillar}: ${data.feedback || data.summary || 'High performing'}`);
            });
    }

    // Try deepInsights (CSV/Meta analysis)
    if (analysisResult.deepInsights && Array.isArray(analysisResult.deepInsights)) {
        analysisResult.deepInsights
            .filter(i => i && i.insightType === 'DRIVER')
            .slice(0, 3)
            .forEach(insight => {
                whatWorks.push(`${insight.title}: ${insight.conclusion || insight.observation || ''}`);
            });
    }

    // Try strategic_grid
    if (analysisResult.strategic_grid && Array.isArray(analysisResult.strategic_grid)) {
        analysisResult.strategic_grid
            .filter(s => s && s.impact === 'High')
            .slice(0, 2)
            .forEach(strategy => {
                whatWorks.push(`Strategy: ${strategy.title} - ${strategy.recommendation || ''}`);
            });
    }

    // Try executive_verdict
    if (analysisResult.executive_verdict) {
        const verdict = analysisResult.executive_verdict;
        if (verdict.headline) {
            whatWorks.push(`Key Finding: ${verdict.headline}`);
        }
    }

    const pattern = {
        summary: `High-performing ${actionType} analysis (score: ${score})`,
        whatWorks: whatWorks.length > 0 ? whatWorks : ['High overall score achieved'],
        context: imageContext,
        score: score,
        keyMetrics: analysisResult.key_metrics || analysisResult.truthMetrics || null
    };

    const embedding = await generateEmbedding(apiKey, JSON.stringify(pattern));

    const memoryDoc = {
        userId,
        workspaceId: workspaceId || null,
        type: 'positive_example',
        actionType: actionType || 'analysis',
        pattern,
        embedding,
        source: 'automatic',
        weight,
        usageCount: 0,
        successRate: score / 100,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        scope: 'user'
    };

    // Store in USER scope
    const collectionRef = getMemoryCollection('user', userId, null);
    const ref = await collectionRef.add(memoryDoc);

    logger.info("learning.high_score.stored", {
        userId,
        score,
        memoryId: ref.id,
        path: ref.path
    });

    return ref.id;
}

async function learnFromUserAction(params) {
    const {
        apiKey,
        userId,
        workspaceId,
        actionType,
        contentType,
        contentData,
        promptUsed
    } = params;

    const positiveActions = ['download', 'save_to_library', 'share', 'copy_prompt'];

    if (!positiveActions.includes(actionType)) return null;

    const pattern = {
        summary: `User ${actionType} - indicates satisfaction`,
        contentType,
        promptUsed: promptUsed?.substring(0, 500),
        action: actionType
    };

    const embedding = await generateEmbedding(apiKey,
        `${contentType} ${actionType} ${promptUsed || ''}`
    );

    const memoryDoc = {
        userId,
        workspaceId: workspaceId || null,
        type: 'implicit_positive',
        actionType: contentType,
        pattern,
        embedding,
        source: 'user_action',
        usageCount: 0,
        successRate: 0.7,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        scope: 'user'
    };

    const collectionRef = getMemoryCollection('user', userId, null);
    const ref = await collectionRef.add(memoryDoc);

    return ref.id;
}

async function learnFromPatternRecognition(params) {
    // This function requires aggressive scanning of past memories
    // For now, we skip recursive pattern recognition in this refactor
    // to focus on the core hierarchical structure.
    return null;
}

/**
 * Get relevant context for any analysis type
 */
async function getAnalysisContext(params) {
    const { apiKey, userId, workspaceId, analysisType, query } = params;

    return await buildEnhancedContext({
        apiKey,
        userId,
        workspaceId,
        query: `${analysisType} ${query}`,
        actionType: analysisType,
        language: 'en'
    });
}

function extractAnalysisPatterns(result, type) {
    const patterns = [];

    if (!result) return patterns;

    // Universal Patterns
    if (result.deepInsights && Array.isArray(result.deepInsights)) {
        result.deepInsights
            .filter(i => i && (i.insightType === 'DRIVER' || i.confidence === 'High'))
            .slice(0, 3)
            .forEach(insight => {
                patterns.push({
                    finding: insight.title || 'Performance Driver',
                    insight: `${insight.observation || ''} → ${insight.recommendation || insight.conclusion || ''}`
                });
            });
    }

    if (result.executive_verdict && result.executive_verdict.summary) {
        patterns.push({
            finding: 'Executive Summary',
            insight: result.executive_verdict.summary.substring(0, 500)
        });
    }

    return patterns.slice(0, 7);
}

/**
 * ═══════════════════════════════════════════════════════════════
 * LEVEL 1: USER-SPECIFIC LEARNING (Hierarchical)
 * ═══════════════════════════════════════════════════════════════
 */

async function storeUserCorrection(params) {
    const {
        apiKey,
        userId,
        originalOutput,
        correction,
        context,
        actionType,
        scope = 'user',
        workspaceId
    } = params;

    const weight = parseLearningWeight(context);
    const cleanContext = context?.replace(/\[weight:\w+\]/, '').trim() || '';
    const embedding = await generateEmbedding(apiKey, `${cleanContext} ${correction}`);

    const pattern = {
        summary: "User correction",
        rule: correction,
        triggers: [actionType]
    };

    const isPositive = correction.includes('[POSITIVE]');
    const initialSuccessRate = isPositive ? 0.9 : null;

    const memoryDoc = {
        userId,
        workspaceId: workspaceId || null,
        scope,
        type: isPositive ? 'positive_feedback' : 'user_correction',
        actionType,
        originalOutput: originalOutput.substring(0, 2000),
        correction,
        context: cleanContext,
        pattern,
        embedding,
        weight,
        usageCount: 0,
        successRate: initialSuccessRate,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
    };

    // Determined Collection Path
    const collectionRef = getMemoryCollection(scope, userId, workspaceId);

    const ref = await collectionRef.add(memoryDoc);

    logger.info("memory.stored", {
        userId,
        scope,
        path: ref.path,
        memoryId: ref.id
    });

    return ref.id;
}

async function saveAnalysisMemory(params) {
    const {
        apiKey,
        userId,
        workspaceId,
        scope = 'user',
        analysisType,
        fileName,
        consolidatedInsights,
        keyMetrics,
        score
    } = params;

    const pattern = {
        summary: consolidatedInsights.summary || `Analysis execution for ${fileName}`,
        rule: consolidatedInsights.recommendation || "Follow analysis insights",
        triggers: [analysisType, fileName].filter(Boolean),
        examples: consolidatedInsights.keyPoints || [],
        whatWorks: consolidatedInsights.whatWorks || []
    };

    const contextData = {
        analysisType,
        fileName,
        keyMetrics,
        score
    };

    const embedding = await generateEmbedding(apiKey, `${pattern.summary} ${pattern.rule} ${fileName}`);

    const memoryDoc = {
        userId,
        workspaceId: workspaceId || null,
        scope,
        type: 'analysis_memory',
        actionType: analysisType,
        pattern,
        context: contextData,
        embedding,
        weight: score >= 85 ? 1.5 : 1.0,
        usageCount: 0,
        successRate: score ? score / 100 : 0.7,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
    };

    const collectionRef = getMemoryCollection(scope, userId, workspaceId);
    const ref = await collectionRef.add(memoryDoc);

    logger.info("analysis_memory.stored", {
        userId,
        scope,
        path: ref.path,
        memoryId: ref.id
    });

    return ref.id;
}

/**
 * Retrieve User Memories (Scoped to hierarchical collections)
 */
async function retrieveUserMemories(params) {
    const { apiKey, userId, workspaceId, scope, query, actionType, limit = 5 } = params;

    const embedding = await generateEmbedding(apiKey, query);

    // Dynamic Collection Reference
    let queryRef;
    try {
        queryRef = getMemoryCollection(scope, userId, workspaceId);
    } catch (e) {
        logger.warn("retrieveUserMemories.invalid_scope", { scope, error: e.message });
        return [];
    }

    const snapshot = await queryRef
        .orderBy("createdAt", "desc")
        .limit(50)
        .get();

    if (snapshot.empty) return [];

    const memories = snapshot.docs.map(doc => {
        const data = doc.data();
        const similarity = cosineSimilarity(embedding, data.embedding);
        const weightMultiplier = data.weight || 1.0;
        const adjustedScore = (similarity * 0.6 + (data.successRate || 0.5) * 0.2) * weightMultiplier;

        return {
            id: doc.id,
            ...data,
            relevanceScore: adjustedScore
        };
    });

    const filtered = actionType
        ? memories.filter(m => m.actionType === actionType)
        : memories;

    return filtered
        .sort((a, b) => b.relevanceScore - a.relevanceScore)
        .slice(0, limit);
}

async function deleteUserMemory(params) {
    const { userId, workspaceId, memoryId, scope = 'user' } = params;

    try {
        const memoryRef = getMemoryCollection(scope, userId, workspaceId).doc(memoryId);
        const doc = await memoryRef.get();

        if (doc.exists) {
            await memoryRef.delete();
            logger.info("memory.deleted", {
                userId,
                scope,
                memoryId,
                path: memoryRef.path
            });
            return { success: true, id: memoryId };
        }

        throw new Error("Memory not found");
    } catch (error) {
        logger.error("memory.delete.failed", {
            userId,
            scope,
            memoryId,
            error: error.message
        });
        throw error;
    }
}

/**
 * ═══════════════════════════════════════════════════════════════
 * LEVEL 2 & 3: WORKSPACE & GLOBAL
 * ═══════════════════════════════════════════════════════════════
 */

async function storeWorkspacePattern(params) {
    // Legacy function support - maps to workspace-scoped memory
    return storeUserCorrection({
        ...params,
        scope: 'workspace',
        originalOutput: params.pattern,
        correction: params.pattern,
        actionType: params.patternType
    });
}

function retrieveWorkspacePatterns(params) {
    // Map to generic retrieve with workspace scope
    return retrieveUserMemories({
        ...params,
        scope: 'workspace'
    });
}

function retrieveGlobalPatterns(params) {
    // Map to generic retrieve with global scope
    return retrieveUserMemories({
        ...params,
        scope: 'global',
        userId: 'system' // Global doesn't need real userId
    });
}

/**
 * AGGREGATE GLOBAL PATTERNS
 * Uses Collection Group Query to scan ALL memories
 */
async function aggregateGlobalPatterns(apiKey) {
    try {
        // Scan all 'memories' subcollections across the entire database
        const snapshot = await db.collectionGroup('memories')
            .where("successRate", ">=", 0.8)
            .limit(500)
            .get();

        if (snapshot.empty) {
            logger.info("global_aggregation.no_data");
            return;
        }

        logger.info("global_aggregation.scanned", { count: snapshot.size });

        // Group by actionType for clustering
        const byActionType = {};

        snapshot.docs.forEach(doc => {
            const data = doc.data();
            const actionType = data.actionType || 'general';

            if (!byActionType[actionType]) {
                byActionType[actionType] = [];
            }

            byActionType[actionType].push({
                id: doc.id,
                ...data
            });
        });

        // For each action type, find common patterns
        for (const [actionType, memories] of Object.entries(byActionType)) {
            if (memories.length >= LEARNING_THRESHOLDS.MIN_PATTERNS_FOR_AGGREGATION) {
                await createGlobalPattern(apiKey, actionType, memories);
            }
        }

        logger.info("global_aggregation.complete", {
            actionTypes: Object.keys(byActionType).length
        });

    } catch (error) {
        logger.error("global_aggregation.failed", { error: error.message });
    }
}

async function createGlobalPattern(apiKey, actionType, memories) {
    try {
        // Simple aggregation: take the highest performing patterns
        const topPatterns = memories
            .sort((a, b) => (b.successRate || 0) - (a.successRate || 0))
            .slice(0, 5);

        const consolidatedPattern = {
            summary: `Best practices for ${actionType}`,
            rule: topPatterns.map(p => p.pattern?.rule).filter(Boolean).join(' | '),
            triggers: [actionType],
            examples: topPatterns.map(p => p.pattern?.summary).filter(Boolean)
        };

        const embedding = await generateEmbedding(
            apiKey,
            `${consolidatedPattern.summary} ${consolidatedPattern.rule}`
        );

        const globalMemoryDoc = {
            userId: 'system',
            workspaceId: null,
            scope: 'global',
            type: 'aggregated_pattern',
            actionType,
            pattern: consolidatedPattern,
            embedding,
            weight: LEARNING_WEIGHTS.high,
            usageCount: 0,
            successRate: topPatterns.reduce((sum, p) => sum + (p.successRate || 0), 0) / topPatterns.length,
            sourceCount: memories.length,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
        };

        const collectionRef = getMemoryCollection('global', null, null);
        const ref = await collectionRef.add(globalMemoryDoc);

        logger.info("global_pattern.created", {
            actionType,
            memoryId: ref.id,
            sourceCount: memories.length
        });

        return ref.id;
    } catch (error) {
        logger.error("global_pattern.creation_failed", {
            actionType,
            error: error.message
        });
        return null;
    }
}

/**
 * ═══════════════════════════════════════════════════════════════
 * EXPERIMENT TRACKING
 * ═══════════════════════════════════════════════════════════════
 */

async function startExperiment(params) {
    const { userId, workspaceId, actionType, action, metricsBefore, memoriesUsed = [] } = params;

    const experimentDoc = {
        userId,
        workspaceId,
        actionType,
        action,
        metricsBefore,
        metricsAfter: null,
        memoriesUsed,
        status: 'MONITORING',
        createdAt: FieldValue.serverTimestamp()
    };

    const ref = await db.collection(COLLECTIONS.EXPERIMENTS).add(experimentDoc);
    return ref.id;
}

async function completeExperiment(params) {
    const { experimentId, metricsAfter, outcome } = params;

    const experimentRef = db.collection(COLLECTIONS.EXPERIMENTS).doc(experimentId);
    await experimentRef.update({
        metricsAfter,
        outcome,
        status: 'COMPLETED',
        completedAt: FieldValue.serverTimestamp()
    });

    return { experimentId, outcome };
}

async function retrieveExperiments(params) {
    const { userId, workspaceId, status, limit = 20 } = params;
    let queryRef = db.collection(COLLECTIONS.EXPERIMENTS);

    if (workspaceId) queryRef = queryRef.where("workspaceId", "==", workspaceId);
    else queryRef = queryRef.where("userId", "==", userId);

    if (status) queryRef = queryRef.where("status", "==", status);

    const snapshot = await queryRef.orderBy("createdAt", "desc").limit(limit).get();
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

/**
 * ═══════════════════════════════════════════════════════════════
 * CONTEXT BUILDER
 * ═══════════════════════════════════════════════════════════════
 */

async function buildEnhancedContext(params) {
    const { apiKey, userId, workspaceId, query, actionType, language = 'en' } = params;

    const [userMemories, workspaceMemories, globalMemories] = await Promise.all([
        retrieveUserMemories({ apiKey, userId, scope: 'user', query, actionType, limit: 5 }).catch(() => []),
        workspaceId ? retrieveUserMemories({ apiKey, userId, workspaceId, scope: 'workspace', query, actionType, limit: 3 }).catch(() => []) : [],
        retrieveUserMemories({ apiKey, userId: 'system', scope: 'global', query, actionType, limit: 2 }).catch(() => [])
    ]);

    const contextParts = [];

    if (userMemories.length > 0) {
        contextParts.push(formatContextSection(userMemories, language, 'USER'));
    }
    if (workspaceMemories.length > 0) {
        contextParts.push(formatContextSection(workspaceMemories, language, 'WORKSPACE'));
    }
    if (globalMemories.length > 0) {
        contextParts.push(formatContextSection(globalMemories, language, 'GLOBAL'));
    }

    return {
        contextString: contextParts.join('\n\n'),
        memoriesUsed: [...userMemories, ...workspaceMemories, ...globalMemories],
        memoryCount: userMemories.length + workspaceMemories.length + globalMemories.length
    };
}

function formatContextSection(memories, language, type) {
    const headers = {
        'USER': language === 'lv' ? '📝 TAVAS PREFERENCES:' : '📝 YOUR PREFERENCES:',
        'WORKSPACE': language === 'lv' ? '🏢 KOMANDAS VADLĪNIJAS:' : '🏢 TEAM GUIDELINES:',
        'GLOBAL': language === 'lv' ? '🌍 LABĀKĀ PRAKSE:' : '🌍 BEST PRACTICES:'
    };

    const items = memories.map(m => `• ${m.pattern.summary || 'Insight'}: ${m.pattern.rule || ''}`);
    return `${headers[type]}\n${items.join('\n')}`;
}

/**
 * ═══════════════════════════════════════════════════════════════
 * HELPER FUNCTIONS
 * ═══════════════════════════════════════════════════════════════
 */

async function generateEmbedding(apiKey, text) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: "models/text-embedding-004",
                content: {
                    parts: [{ text: text.substring(0, 2048) }]
                }
            })
        });

        if (!response.ok) {
            return new Array(768).fill(0);
        }

        const data = await response.json();
        return data.embedding.values;
    } catch (err) {
        logger.error("embedding.failed", { error: err.message });
        return new Array(768).fill(0);
    }
}

function cosineSimilarity(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let dotProduct = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

module.exports = {
    storeUserCorrection,
    retrieveUserMemories,
    deleteUserMemory,
    storeWorkspacePattern,
    retrieveWorkspacePatterns,
    retrieveGlobalPatterns,
    aggregateGlobalPatterns,
    startExperiment,
    completeExperiment,
    retrieveExperiments,
    buildEnhancedContext,
    saveAnalysisMemory,
    learnFromHighScoreAnalysis,
    learnFromUserAction,
    learnFromPatternRecognition,
    learnFromAnalysis,
    getAnalysisContext,
    COLLECTIONS,
    LEARNING_WEIGHTS,
    LEARNING_THRESHOLDS
};