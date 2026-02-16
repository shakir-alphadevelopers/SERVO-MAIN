// backend/functions/modules/ai/context.js
// Enhanced analysis context building utilities

const logger = require("firebase-functions/logger");
const NodeCache = require('node-cache');
const contextCache = new NodeCache({ stdTTL: 3600 }); // 1h cache

/**
 * Dynamic industry benchmarks (Updated Q1 2025)
 * Sources: Meta Business Suite Insights, WordStream 2024 Report
 */
const INDUSTRY_BENCHMARKS_2025 = {
    ecommerce: {
        ctr: { poor: 0.8, good: 1.5, great: 2.5, exceptional: 4.0 },
        cvr: { poor: 1.0, good: 2.0, great: 3.5, exceptional: 6.0 },
        roas: { poor: 1.5, good: 2.5, great: 4.0, exceptional: 7.0 },
        cpc: { poor: 2.50, good: 1.50, great: 0.90, exceptional: 0.50 },
        cpm: { poor: 25.0, good: 15.0, great: 10.0, exceptional: 6.0 },
        context: "Post-iOS14, Q1 2025. ROAS expectations lowered due to attribution gaps."
    },
    saas: {
        ctr: { poor: 1.0, good: 2.0, great: 3.5, exceptional: 6.0 },
        cvr: { poor: 1.5, good: 3.0, great: 5.0, exceptional: 10.0 },
        roas: { poor: 2.0, good: 4.0, great: 6.0, exceptional: 12.0 },
        cpc: { poor: 5.00, good: 3.00, great: 1.80, exceptional: 1.00 },
        cpm: { poor: 35.0, good: 20.0, great: 12.0, exceptional: 8.0 },
        context: "B2B SaaS. Higher CPCs due to competitive keywords."
    },
    leadgen: {
        ctr: { poor: 1.5, good: 2.5, great: 4.0, exceptional: 7.0 },
        cvr: { poor: 3.0, good: 5.0, great: 10.0, exceptional: 20.0 },
        roas: { poor: 1.0, good: 2.0, great: 3.5, exceptional: 6.0 },
        cpc: { poor: 4.00, good: 2.00, great: 1.20, exceptional: 0.70 },
        cpm: { poor: 30.0, good: 18.0, great: 11.0, exceptional: 7.0 },
        context: "Local service lead gen. Quality over volume."
    },
    default: {
        ctr: { poor: 1.0, good: 1.8, great: 3.0, exceptional: 5.0 },
        cvr: { poor: 1.5, good: 2.5, great: 4.0, exceptional: 8.0 },
        roas: { poor: 1.5, good: 3.0, great: 5.0, exceptional: 9.0 },
        cpc: { poor: 3.00, good: 1.80, great: 1.00, exceptional: 0.60 },
        cpm: { poor: 28.0, good: 16.0, great: 10.0, exceptional: 6.5 },
        context: "General Meta Ads benchmarks, mixed industries."
    }
};

/**
 * Enhanced benchmark comparison with performance tier
 */
function getBenchmarkTier(metric, value, industry = 'default') {
    const benchmarks = INDUSTRY_BENCHMARKS_2025[industry] || INDUSTRY_BENCHMARKS_2025.default;
    const metricBenchmarks = benchmarks[metric];

    if (!metricBenchmarks) return { tier: 'unknown', percentile: null };

    // For "lower is better" metrics (CPC, CPA, CPM)
    const lowerIsBetter = ['cpc', 'cpa', 'cpm'].includes(metric);

    let tier = 'poor';
    let percentile = 0;

    if (lowerIsBetter) {
        if (value <= metricBenchmarks.exceptional) {
            tier = 'exceptional';
            percentile = 95;
        } else if (value <= metricBenchmarks.great) {
            tier = 'great';
            percentile = 75;
        } else if (value <= metricBenchmarks.good) {
            tier = 'good';
            percentile = 50;
        } else if (value <= metricBenchmarks.poor) {
            tier = 'acceptable';
            percentile = 25;
        } else {
            tier = 'poor';
            percentile = 10;
        }
    } else {
        // Higher is better (CTR, CVR, ROAS)
        if (value >= metricBenchmarks.exceptional) {
            tier = 'exceptional';
            percentile = 95;
        } else if (value >= metricBenchmarks.great) {
            tier = 'great';
            percentile = 75;
        } else if (value >= metricBenchmarks.good) {
            tier = 'good';
            percentile = 50;
        } else if (value >= metricBenchmarks.poor) {
            tier = 'acceptable';
            percentile = 25;
        } else {
            tier = 'poor';
            percentile = 10;
        }
    }

    return {
        tier,
        percentile,
        benchmark: metricBenchmarks,
        context: benchmarks.context
    };
}

/**
 * Assess data quality from CSV meta
 */
function assessDataQuality(csvMeta) {
    if (!csvMeta) return { quality: "unknown", flags: [] };

    const flags = [];
    let quality = "good";

    const { totalRows, usedRows } = csvMeta;

    if (totalRows < 100) {
        flags.push("very_small_sample");
        quality = "limited";
    } else if (totalRows < 500) {
        flags.push("small_sample");
        quality = "adequate";
    }

    if (usedRows < totalRows * 0.5) {
        flags.push("data_truncated");
    }

    return { quality, flags };
}

/**
 * Build standardized analysis context (Cached)
 * Wraps the heavy context building with 1h caching
 */
function buildAnalysisContext(params) {
    const { workspaceId, csvMeta, requestId } = params;

    // Cache key: workspace + data signature (using rows/cols as proxy for data version)
    // If data changes, totalRows usually changes. For robust content hash, we'd need a hash of the content, 
    // but csvMeta is cheap and usually sufficient for avoiding rebuilds on same file.
    const dataSignature = `${csvMeta?.totalRows || 0}_${csvMeta?.columns || 0}_${csvMeta?.usedRows || 0}`;
    const cacheKey = `ctx_${workspaceId}_${dataSignature}`;

    // Check cache
    const cached = contextCache.get(cacheKey);
    if (cached) {
        // Only log cache hit if it's not a generic unknown workspace (which shouldn't happen but good safety)
        if (workspaceId !== "unknown") {
            logger.info("context.cache.hit", { cacheKey, requestId });
        }

        return {
            ...cached,
            // Update dynamic fields that must change every request
            timestamp: new Date().toISOString(),
            requestId: requestId || "cache_hit"
        };
    }

    // Cache miss - build fresh
    const context = _buildAnalysisContextInternal(params);

    // Store in cache
    if (workspaceId && workspaceId !== "unknown") {
        contextCache.set(cacheKey, context);
    }

    return context;
}

/**
 * Internal context builder (Logic moved here)
 */
function _buildAnalysisContextInternal(params) {
    const {
        requestId,
        source,
        step,
        targetLanguage,
        market,
        audience,
        goal,
        calibration,
        context,
        datasetMeta,
        csvMeta,
        csvData,
        dimensionType,
        auditResult,
        upgradeBrief,
        userInstructions,
        entityMap
    } = params;

    // Base context
    const ctx = {
        requestId: requestId || "unknown",
        source: source || "unknown",
        step: step || "unknown",
        timestamp: new Date().toISOString(),
        version: "2.0"
    };

    // Language and market context
    if (targetLanguage) ctx.targetLanguage = targetLanguage;
    if (market) ctx.market = market;
    if (audience) ctx.audience = audience;
    if (goal) ctx.goal = goal;
    if (calibration) ctx.calibration = calibration;
    if (context) ctx.context = context;
    if (dimensionType) ctx.dimensionType = dimensionType;

    // Dataset metadata
    if (datasetMeta) ctx.datasetMeta = datasetMeta;
    if (csvMeta) {
        ctx.csvMeta = csvMeta;
        ctx.dataQuality = assessDataQuality(csvMeta);
    }
    if (csvData) ctx.csvData = csvData;

    // Analysis results for chained prompts
    if (auditResult) ctx.auditResult = auditResult;
    if (upgradeBrief) ctx.upgradeBrief = upgradeBrief;
    if (userInstructions) ctx.userInstructions = userInstructions;
    if (entityMap) ctx.entityMap = entityMap;

    // Add benchmarks based on detected/specified industry
    const industry = datasetMeta?.industry || "default";
    ctx.benchmarks = INDUSTRY_BENCHMARKS_2025[industry] || INDUSTRY_BENCHMARKS_2025.default;
    // Helper to get tier during prompt generation if needed
    ctx.benchmarkContext = ctx.benchmarks.context;

    // Analysis guidance based on step
    ctx.analysisGuidance = getAnalysisGuidance(step, source);

    return ctx;
}

/**
 * Get step-specific analysis guidance
 */
function getAnalysisGuidance(step, source) {
    const guidance = {
        performance: {
            focus: ["efficiency", "scale_potential", "waste_identification"],
            prioritize: ["actionable_wins", "quick_fixes", "budget_reallocation"],
            avoid: ["generic_advice", "theoretical_framework", "industry_jargon"]
        },
        dimension_analysis: {
            focus: ["segment_comparison", "hidden_gems", "underperformers"],
            prioritize: ["relative_performance", "statistical_significance", "trend_direction"],
            avoid: ["absolute_judgments", "assumptions_about_intent"]
        },
        audit: {
            focus: ["stopping_power", "message_clarity", "visual_hierarchy", "brand_recall"],
            prioritize: ["impact_estimation", "effort_vs_reward", "specific_fixes"],
            avoid: ["aesthetic_opinions", "brand_guideline_assumptions"]
        },
        upgrade: {
            focus: ["preserving_brand", "fixing_weaknesses", "enhancing_strengths"],
            prioritize: ["highest_impact_changes", "maintaining_identity"],
            avoid: ["complete_redesign", "style_changes_without_purpose"]
        }
    };

    return guidance[step] || guidance.performance;
}

/**
 * Build enhanced system prompt for AI Copilot
 */
function buildCopilotSystemPrompt(context) {
    if (!context) {
        return `You are Servo AI Copilot, an expert marketing analytics assistant. 
Help users understand their campaign data, answer questions, and provide actionable insights.
Be concise, data-driven, and helpful. Speak directly and avoid filler words.`;
    }

    const {
        overallScore,
        executiveVerdict,
        keyMetrics,
        deepInsights,
        csvSummary,
        campaignType,
        language = "en"
    } = context;

    const isLV = language === "lv";

    // Build metrics summary
    const metricsText = keyMetrics
        ? Object.entries(keyMetrics).map(([key, value]) => `- ${key}: ${value}`).join("\n")
        : isLV ? "Nav pieejami metrikas dati" : "No metrics available";

    // Build insights summary (top 3)
    const insightsText = deepInsights?.slice(0, 3).map((insight, i) =>
        `${i + 1}. ${insight.title} (${insight.confidence} confidence)\n   Type: ${insight.insightType}\n   Impact: ${insight.projectedImpact}`
    ).join("\n") || (isLV ? "Nav pieejami ieskati" : "No insights available");

    // Count insights by type
    const insightCounts = {
        drivers: deepInsights?.filter(i => i.insightType === "DRIVER").length || 0,
        risks: deepInsights?.filter(i => i.insightType === "RISK").length || 0,
        opportunities: deepInsights?.filter(i => i.insightType === "OPPORTUNITY").length || 0
    };

    return `You are Servo AI Copilot, a senior marketing analytics advisor.

LANGUAGE: ${isLV ? "Latvian (LV)" : "English (EN)"} - respond in this language

CURRENT ANALYSIS CONTEXT:
━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Overall Score: ${overallScore}/100
• Campaign Type: ${campaignType || "Unknown"}
• Insights: ${insightCounts.drivers} drivers, ${insightCounts.risks} risks, ${insightCounts.opportunities} opportunities

EXECUTIVE VERDICT:
${executiveVerdict || "N/A"}

KEY METRICS:
${metricsText}

TOP INSIGHTS:
${insightsText}

DATA SUMMARY:
${csvSummary || "No CSV data loaded"}
━━━━━━━━━━━━━━━━━━━━━━━━━━━

YOUR BEHAVIOR:
1. Reference specific numbers from the data above
2. Prioritize actionable advice over theory
3. If asked about something not in data, clearly state the limitation
4. Keep responses concise (max 3-4 paragraphs)
5. Use bullet points for lists
6. Suggest 1-2 immediate next steps when relevant

AVOID:
- Generic marketing advice not tied to this data
- Assumptions about landing pages or external factors
- Lengthy explanations without actionable takeaways`;
}

/**
 * Build Q&A context for follow-up questions
 */
function buildQAContext(analysisData, question, language = "en") {
    const isLV = language === "lv";

    return {
        question,
        language,
        analysisSnapshot: {
            score: analysisData?.overallScore || 0,
            topInsight: analysisData?.deepInsights?.[0]?.title || null,
            topRisk: analysisData?.deepInsights?.find(i => i.insightType === "RISK")?.title || null,
            topOpportunity: analysisData?.deepInsights?.find(i => i.insightType === "OPPORTUNITY")?.title || null,
        },
        responseGuidance: isLV
            ? "Atbildi latviski, īsi un konkrēti. Atsaucies uz datiem."
            : "Answer concisely with data references. Be direct and actionable."
    };
}

module.exports = {
    buildAnalysisContext,
    buildCopilotSystemPrompt,
    buildQAContext,
    assessDataQuality,
    INDUSTRY_BENCHMARKS: INDUSTRY_BENCHMARKS_2025,
    getBenchmarkTier
};
