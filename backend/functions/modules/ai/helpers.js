// backend/functions/modules/ai/helpers.js
// AI helper functions and utilities - ROBUST TIERED MODEL SYSTEM

const { defineSecret } = require("firebase-functions/params");

// Gemini API configuration
const geminiApiKey = defineSecret("GEMINI_API_KEY");

// ============================================================================
// ROBUST TIERED MODEL SYSTEM
// Philosophy: Beta/alpha for quality, v1 for guaranteed reliability
// ============================================================================

/**
 * TIER 1: PRIMARY MODEL (90% usage)
 * - Best balance of quality/speed/cost with full search support
 * - Uses v1beta
 */
const PRIMARY_MODEL = "gemini-3-flash-preview";

/**
 * TIER 1: PRIMARY MODEL (90% usage)
 * - Best balance of quality/speed/cost with full search support
 * - Uses v1beta
 */
/**
 * TIER SYSTEM (Janvāris 2026):
 * - PRIMARY: Jaunākais modelis ar labāko kvalitāti
 * - BACKUP: Stabils produkcijas modelis
 * - EMERGENCY: Augsta kvota, zemāka cena
 * - FALLBACK: Pēdējā iespēja
 */
const V1_FALLBACK_MODEL = "gemini-2.5-flash-lite";

const MODEL_HIERARCHY = {
    PRIMARY: 'gemini-3-flash-preview',    // Jaunākais, labākā kvalitāte
    BACKUP: 'gemini-2.5-flash',           // Stabils, ātrs, produkcijā
    EMERGENCY: 'gemini-2.5-flash-lite'    // Augsta kvota, lētākais
};

const EXPERIMENTAL_MODELS = [MODEL_HIERARCHY.PRIMARY, 'gemini-3-pro-preview'];
const STABLE_MODELS = [MODEL_HIERARCHY.BACKUP, "gemini-2.5-pro", MODEL_HIERARCHY.EMERGENCY];
const FAST_MODELS = [MODEL_HIERARCHY.PRIMARY, MODEL_HIERARCHY.BACKUP, MODEL_HIERARCHY.EMERGENCY];

const TEXT_MODELS = [...EXPERIMENTAL_MODELS, ...STABLE_MODELS];
const THINKING_MODEL = "gemini-3-flash-preview";
const MULTIMODAL_MODELS = [...EXPERIMENTAL_MODELS, ...STABLE_MODELS];

// IMAGE GENERATION MODELS - Updated Jan 2026
// Imagen 3.0-001 and 2.0 deprecated, using Imagen 4.0 and 3.0-002
const IMAGE_GEN_MODELS = [
    {
        name: 'imagen-4.0-generate-001',
        endpoint: 'v1beta',
        priority: 1,
        description: 'Imagen 4 Standard (GA)'
    },
    {
        name: 'imagen-4.0-fast-generate-001',
        endpoint: 'v1beta',
        priority: 2,
        description: 'Imagen 4 Fast - optimized for speed'
    },
    {
        name: 'imagen-3.0-generate-002',
        endpoint: 'v1beta',
        priority: 3,
        description: 'Stable Imagen 3 (fallback)'
    }
];

// IMAGE EDITING MODELS - Models that can EDIT existing images (not just generate)
// These models support inputting an image and outputting a modified version
// UPDATED: Gemini 3 Pro prioritized for highest quality per user request
const IMAGE_EDIT_MODELS = [
    {
        name: 'gemini-3-pro-image-preview',   // Highest quality - user requested
        endpoint: 'v1beta',
        priority: 1,
        supportsImageOutput: true,
        description: 'Gemini 3 Pro Image Preview - Professional quality with Thinking'
    },
    {
        name: 'gemini-2.5-flash-image',      // GA fallback, fast & cost-effective
        endpoint: 'v1beta',
        priority: 2,
        supportsImageOutput: true,
        description: 'Gemini 2.5 Flash Image - State-of-the-art editing, fast & cost-effective'
    }
];

// IMAGE GENERATION & EDITING
// Use Gemini models that support image OUTPUT (not just analysis)
// IMAGE_GEN_MODELS defined above

// Legacy constants for backward compatibility
const GEMINI_TEXT_MODEL_PRIMARY = TEXT_MODELS[0];
const GEMINI_TEXT_MODEL_FALLBACK = V1_FALLBACK_MODEL;

const PROJECT_ID = "gen-lang-client-0164773555";

// ============================================================================
// API ENDPOINT UTILITIES
// ============================================================================

/**
 * Determine if a model is experimental (uses v1beta)
 * @param {string} model - Model name
 * @returns {boolean} True if experimental
 */
function isExperimentalModel(model) {
    return model.includes('preview') ||
        model.includes('exp') ||
        model.includes('alpha') ||
        model.includes('thinking');
}

/**
 * Get the appropriate API endpoint for a model
 * @param {string} model - Model name
 * @param {string} apiKey - API key
 * @param {boolean} forceV1 - Force v1 endpoint (for fallback)
 * @returns {string} Full API URL
 */
function getGeminiEndpoint(model, apiKey, forceV1 = false) {
    const apiVersion = forceV1 ? 'v1' : 'v1beta';
    return `https://generativelanguage.googleapis.com/${apiVersion}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

/**
 * Get tier information for a model
 * @param {string} model - Model name
 * @returns {Object} Tier info with name and number
 */
function getModelTier(model) {
    if (EXPERIMENTAL_MODELS.includes(model)) {
        return { tier: 1, name: 'experimental', apiVersion: 'v1beta' };
    }
    if (STABLE_MODELS.includes(model)) {
        return { tier: 2, name: 'stable', apiVersion: 'v1beta' };
    }
    if (model === V1_FALLBACK_MODEL) {
        return { tier: 3, name: 'v1-fallback', apiVersion: 'v1' };
    }
    return { tier: 0, name: 'unknown', apiVersion: 'v1beta' };
}

// ============================================================================
// JSON PARSING UTILITIES
// ============================================================================

/**
 * Extract JSON from text (LLM-safe)
 */
function extractJsonFromText(raw) {
    if (!raw) return null;
    const fenced = raw.match(/```json\s*([\s\S]*?)\s*```/i);
    if (fenced && fenced[1]) return fenced[1].trim();

    const firstBrace = raw.indexOf("{");
    const lastBrace = raw.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        return raw.slice(firstBrace, lastBrace + 1).trim();
    }

    return null;
}

/**
 * Sanitize JSON candidate
 */
function sanitizeJsonCandidate(s) {
    if (!s) return s;
    let out = String(s);
    out = out.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
    out = out.replace(/[""]/g, '"').replace(/['']/g, "'");
    out = out.replace(/\r?\n/g, " ");
    return out.trim();
}

/**
 * Safe JSON parse
/**
 * Safe JSON parse with comprehensive multi-pass auto-repair
 * Handles common Gemini API issues:
 * - Markdown code blocks (```json ... ```)
 * - Trailing commas
 * - Truncated responses (missing closing brackets)
 * - Malformed array elements at position N
 * - Unescaped quotes
 */
function safeParseJson(rawText) {
    if (!rawText || typeof rawText !== 'string') {
        return {
            ok: false,
            error: 'Invalid input: expected string',
            rawText,
            candidate: null
        };
    }

    // Pass 1: Extract from markdown fences if present
    let extracted = extractJsonFromText(rawText) || rawText;

    // Pass 2: Aggressive cleanup of markdown-like artifacts if extract failed
    // Sometimes models output `Result: { ... }` or just raw text with braces
    if (!extracted.trim().startsWith('{') && !extracted.trim().startsWith('[')) {
        const firstBrace = extracted.indexOf('{');
        const firstBracket = extracted.indexOf('[');
        const start = (firstBrace > -1 && firstBracket > -1)
            ? Math.min(firstBrace, firstBracket)
            : Math.max(firstBrace, firstBracket);

        if (start > -1) {
            extracted = extracted.substring(start);
        }
    }

    let candidate = sanitizeJsonCandidate(extracted);

    // ATTEMPT 1: Direct parse
    try {
        return { ok: true, data: JSON.parse(candidate) };
    } catch (e1) {
        // REPAIR STRATEGY 1: Remove trailing commas
        // Fixes: [1, 2,] -> [1, 2] and {"a": 1,} -> {"a": 1}
        let repaired = candidate.replace(/,\s*([\]}])/g, '$1');

        try {
            return { ok: true, data: JSON.parse(repaired) };
        } catch (e2) {
            // REPAIR STRATEGY 2: Fix malformed array elements
            // Error like "Expected ',' or ']' after array element at position 29900"
            const posMatch = e2.message.match(/position (\d+)/);
            if (posMatch) {
                const errorPos = parseInt(posMatch[1]);
                // Try to fix by adding missing comma or closing bracket at error position
                const before = repaired.substring(0, errorPos);
                const after = repaired.substring(errorPos);

                // Common fixes at error position
                const fixes = [
                    before + ',' + after,  // Missing comma
                    before + ']' + after,  // Missing closing bracket
                    before + '}' + after,  // Missing closing brace
                    before.slice(0, -1) + after, // Remove last char before position
                ];

                for (const fix of fixes) {
                    try {
                        return { ok: true, data: JSON.parse(fix) };
                    } catch { /* Continue to next fix */ }
                }
            }

            // REPAIR STRATEGY 3: Handle truncated responses
            // If it ends with something other than } or ], try appending
            const lastChar = repaired.trim().slice(-1);
            if (lastChar !== '}' && lastChar !== ']') {
                // Count opening vs closing brackets to determine what's needed
                const openBraces = (repaired.match(/{/g) || []).length;
                const closeBraces = (repaired.match(/}/g) || []).length;
                const openBrackets = (repaired.match(/\[/g) || []).length;
                const closeBrackets = (repaired.match(/]/g) || []).length;

                const needBraces = openBraces - closeBraces;
                const needBrackets = openBrackets - closeBrackets;

                // Build the closing sequence
                let closing = '';
                for (let i = 0; i < needBrackets; i++) closing += ']';
                for (let i = 0; i < needBraces; i++) closing += '}';

                if (closing) {
                    try {
                        return { ok: true, data: JSON.parse(repaired + closing) };
                    } catch { /* Continue */ }
                }
            }

            // REPAIR STRATEGY 4: Remove content after last valid closing
            // Sometimes there's trailing text after the JSON
            const lastValidBrace = repaired.lastIndexOf('}');
            const lastValidBracket = repaired.lastIndexOf(']');
            const lastValid = Math.max(lastValidBrace, lastValidBracket);

            if (lastValid > 0 && lastValid < repaired.length - 1) {
                const truncated = repaired.substring(0, lastValid + 1);
                try {
                    return { ok: true, data: JSON.parse(truncated) };
                } catch { /* Continue */ }
            }

            // All repair strategies failed
            return {
                ok: false,
                error: e1.message, // Return original error
                rawText: rawText.substring(0, 500), // Truncate for logging
                candidate: candidate.substring(0, 500),
                repairAttempted: true,
                errorPosition: posMatch ? parseInt(posMatch[1]) : null
            };
        }
    }
}


// ============================================================================
// ANALYSIS SCHEMA (For Structured Outputs)
// ============================================================================

const ANALYSIS_SCHEMA = {
    type: "OBJECT",
    properties: {
        integrated_score: {
            type: "OBJECT",
            description: "Adaptive Integrated Score (AIS). Do not calculate this. The backend will calculate it.",
            properties: {
                aisScore: { type: "NUMBER" },
                displayScore: { type: "NUMBER" },
                state: { type: "STRING" },
                dimensions: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            name: { type: "STRING" },
                            score: { type: "NUMBER" },
                            available: { type: "BOOLEAN" },
                            baseWeight: { type: "NUMBER" },
                            normalizedWeight: { type: "NUMBER" },
                            excludedReason: { type: "STRING" }
                        }
                    }
                }
            }
        },
        executive_verdict: {
            type: "OBJECT",
            properties: {
                headline: { type: "STRING", description: "Verdict with at least one number (e.g. Cost-Efficient Lead Generation at €5.34 CPA)" },
                sub_headline: { type: "STRING", description: "Evidence strip with hard numbers (e.g. 71 leads at €5.34 CPA | €378.81 spend | 2.03% CTR)" },
                summary: { type: "STRING", description: "3-sentence structure: (1) What's working with numbers, (2) What's limiting with numbers, (3) Highest lever with expected impact range" },
                micro_bridge: { type: "STRING", description: "Short 3-5 word score explanation (e.g. Efficiency strong, scale constrained)" },
                benchmarks_used: {
                    type: "ARRAY",
                    description: "MANDATORY: Sources used for benchmark comparisons",
                    items: {
                        type: "OBJECT",
                        properties: {
                            source_name: { type: "STRING", description: "Name of benchmark source (e.g. WordStream 2025)" },
                            url: { type: "STRING", description: "URL if available from grounding search" },
                            metric_informed: { type: "STRING", description: "Which metric this informs (CTR, CPA, ROAS)" },
                            benchmark_value: { type: "STRING", description: "The benchmark value" },
                            note: { type: "STRING", description: "Additional context or 'No external benchmarks' statement" }
                        },
                        required: ["source_name"]
                    }
                }
            },
            required: ["headline", "sub_headline", "summary", "micro_bridge", "benchmarks_used"]
        },
        key_metrics: {
            type: "OBJECT",
            description: "6 key metrics. If any metric is 0 or unavailable, use fallback metric.",
            properties: {
                spend: { type: "STRING", description: "Total spend (always available)" },
                conversions: { type: "STRING", description: "Leads/Results/Purchases. Fallback: Clicks" },
                cpa: { type: "STRING", description: "Cost per conversion. Fallback: CTR if no conversions" },
                ctr: { type: "STRING", description: "Click-through rate. Fallback: CPM" },
                cpm: { type: "STRING", description: "Cost per 1000 impressions. Fallback: Reach" },
                cpc: { type: "STRING", description: "Cost per click. Fallback: Impressions" }
            },
            required: ["spend", "conversions", "cpa", "ctr", "cpm", "cpc"]
        },
        key_metrics_context: {
            type: "OBJECT",
            description: "Short 1-4 word context for each key metric.",
            properties: {
                spend: { type: "STRING" },
                conversions: { type: "STRING" },
                cpa: { type: "STRING" },
                ctr: { type: "STRING" },
                cpm: { type: "STRING" },
                cpc: { type: "STRING" }
            },
            required: ["spend", "conversions", "cpa", "ctr", "cpm", "cpc"]
        },
        strategic_grid: {
            type: "ARRAY",
            items: {
                type: "OBJECT",
                properties: {
                    category: { type: "STRING", enum: ["Performance Drivers", "Watch-outs", "Opportunities"] },
                    confidence: { type: "STRING", enum: ["High", "Medium", "Low"] },
                    impact: { type: "STRING", enum: ["High", "Medium", "Low"] },
                    title: { type: "STRING" },
                    thesis: { type: "STRING", description: "One-sentence thesis in plain business language" },
                    projected_impact: { type: "STRING", description: "Quantified impact (e.g. '+15 Leads', '-10% CPA')" },
                    observation: { type: "STRING" },
                    meaning: { type: "STRING", description: "Why this observation matters (Interpretation)" },
                    tag: {
                        type: "STRING",
                        enum: [
                            "Creative",
                            "Audience",
                            "Bidding",
                            "Budget",
                            "Structure",
                            "Platform",
                            "Offer",
                            "Funnel",
                            "Data"
                        ]
                    },
                    conclusion: { type: "STRING" },
                    recommendation: { type: "STRING" },
                    chart_config: {
                        type: "OBJECT",
                        description: "Primary Chart Configuration",
                        properties: {
                            type: { type: "STRING", enum: ["line", "bar", "pie", "scatter", "histogram"] },
                            title: { type: "STRING" },
                            context_copy: { type: "STRING", description: "Micro-copy explaining why this chart is shown" },
                            xAxisLabel: { type: "STRING" },
                            yAxisLabel: { type: "STRING" },
                            data: {
                                type: "ARRAY",
                                items: {
                                    type: "OBJECT",
                                    properties: {
                                        name: { type: "STRING" },
                                        value: { type: "NUMBER" },
                                        color: { type: "STRING" }
                                    },
                                    required: ["name", "value"]
                                }
                            }
                        },
                        required: ["type", "title", "data", "context_copy"]
                    },
                    secondary_chart_config: {
                        type: "OBJECT",
                        description: "Context Chart Configuration (Comparison/Trend)",
                        properties: {
                            type: { type: "STRING", enum: ["line", "bar", "pie"] },
                            title: { type: "STRING" },
                            data: {
                                type: "ARRAY",
                                items: {
                                    type: "OBJECT",
                                    properties: {
                                        name: { type: "STRING" },
                                        value: { type: "NUMBER" }
                                    },
                                    required: ["name", "value"]
                                }
                            }
                        }
                    },
                    supporting_signal: {
                        type: "OBJECT",
                        description: "Mini supporting verification signal",
                        properties: {
                            label: { type: "STRING" },
                            value: { type: "STRING" },
                            trend: { type: "STRING", enum: ["up", "down", "flat"] }
                        }
                    },
                },
                required: ["category", "confidence", "impact", "title", "observation", "tag", "conclusion", "recommendation", "chart_config"]
            }
        },
        deepInsights: {
            type: "ARRAY",
            description: "9 insights: 3 DRIVER, 3 RISK, 3 OPPORTUNITY. Each with 5-section structure.",
            items: {
                type: "OBJECT",
                properties: {
                    id: { type: "STRING" },
                    title: { type: "STRING" },
                    group: { type: "STRING", enum: ["DRIVER", "RISK", "OPPORTUNITY"] },
                    insightType: { type: "STRING", enum: ["DRIVER", "RISK", "OPPORTUNITY"] },
                    // Section 1: OBSERVATION (factual, numbers only)
                    observation: { type: "STRING", description: "SECTION 1: Pure data description with specific numbers. No interpretation." },
                    // Section 2: MEANING (interpretation with comparison)
                    meaning: { type: "STRING", description: "SECTION 2: What these numbers indicate. Compare internally or vs benchmark." },
                    // Section 3: IMPLICATION (renamed from conclusion for clarity)
                    conclusion: { type: "STRING", description: "SECTION 3: What this means for scale/risk/opportunity. Quantify impact." },
                    // Section 4: ACTION/LEVER
                    recommendation: { type: "STRING", description: "SECTION 4: Concrete testable action with expected numeric impact RANGE." },
                    // Section 5: CONFIDENCE JUSTIFICATION
                    confidence_justification: { type: "STRING", description: "SECTION 5: WHY confidence is high/medium/low based on data volume, time range, variance." },
                    // Legacy field kept for backward compat
                    justification: { type: "STRING", description: "Hard numbers proving the conclusion (deprecated, use meaning + conclusion)" },
                    projectedImpact: { type: "STRING", description: "Quantified impact as range (e.g. +10-15 Leads)" },
                    impactValue: { type: "NUMBER" },
                    impactMetric: { type: "STRING" },
                    confidence: { type: "STRING", enum: ["HIGH", "MEDIUM", "LOW"] },
                    chartType: { type: "STRING" },
                    chartSpec: {
                        type: "OBJECT",
                        properties: {
                            title: { type: "STRING", description: "Chart title displayed above chart" },
                            xKey: { type: "STRING" },
                            yKey: { type: "STRING" },
                            xLabel: { type: "STRING", description: "X-axis label" },
                            yLabel: { type: "STRING", description: "Y-axis label with unit" },
                            metricName: { type: "STRING" },
                            unit: { type: "STRING", description: "Unit for tooltip (e.g. EUR, %, Leads)" },
                            decimals: { type: "NUMBER" },
                            series: {
                                type: "ARRAY",
                                items: {
                                    type: "OBJECT",
                                    properties: {
                                        name: { type: "STRING" },
                                        dataKey: { type: "STRING" },
                                        color: { type: "STRING" }
                                    },
                                    required: ["name", "dataKey"]
                                }
                            }
                        },
                        required: ["xKey", "yKey", "series"]
                    },
                    chartData: {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                name: { type: "STRING" },
                                label: { type: "STRING" },
                                value: { type: "NUMBER" }
                            }
                        }
                    },
                    chartReason: { type: "STRING" }
                },
                required: ["title", "group", "observation", "meaning", "conclusion", "recommendation", "confidence_justification", "confidence"]
            }
        },
        score_breakdown: {
            type: "OBJECT",
            description: "Score each dimension 0-100 based on the data.",
            properties: {
                performance: { type: "NUMBER", description: "0-100 based on ROAS/CPA efficiency" },
                delivery: { type: "NUMBER", description: "0-100 based on CTR/CPM health" },
                creative: { type: "NUMBER", description: "0-100 based on creative diversity/fatigue (if data available)" },
                structure: { type: "NUMBER", description: "0-100 based on campaign setup/complexity" }
            },
            required: ["performance", "delivery", "creative", "structure"]
        },
        suggested_actions: {
            type: "ARRAY",
            description: "Generate 5-10 concrete, dimension-based actions. Analyze ALL dimensions (age, gender, placement, device, country, etc.) and suggest specific optimizations.",
            items: {
                type: "OBJECT",
                properties: {
                    label: { type: "STRING", description: "Button text e.g. 'Pause Male 65+ Ads'" },
                    action_type: { type: "STRING", enum: ["PAUSE_AD", "INCREASE_BUDGET", "DECREASE_BUDGET", "CREATE_VARIATION", "EDIT_CREATIVE", "EXCLUDE_AUDIENCE", "FOCUS_SPEND"] },
                    target_id: { type: "STRING", description: "Ad ID, campaign ID, or dimension identifier" },
                    reason: { type: "STRING", description: "2-3 sentence explanation with real numbers" },
                    severity: { type: "STRING", enum: ["critical", "warning", "opportunity", "info"] },
                    dimension_type: { type: "STRING", description: "Which dimension this is from: age, gender, placement, device, country, platform, time_of_day, audience_segment, creative" },
                    dimension_label: { type: "STRING", description: "Human readable label e.g. 'Male 18-24', 'Instagram Stories', 'Mobile'" },
                    metrics: {
                        type: "OBJECT",
                        description: "Real metrics evidence from the data",
                        properties: {
                            ctr: { type: "NUMBER" },
                            cpc: { type: "NUMBER" },
                            cpm: { type: "NUMBER" },
                            spend: { type: "NUMBER" },
                            conversions: { type: "NUMBER" },
                            roas: { type: "NUMBER" }
                        }
                    },
                    predicted_impact: {
                        type: "OBJECT",
                        properties: {
                            daily_savings: { type: "NUMBER" },
                            score_change: { type: "NUMBER" },
                            description: { type: "STRING" }
                        }
                    }
                },
                required: ["label", "action_type", "target_id", "reason", "severity"]
            }
        },
        _meta: {
            type: "OBJECT",
            description: "Metadata about the analysis (optional, auto-populated)",
            properties: {
                type: { type: "STRING", description: "Analysis type: csv, meta, synthesis" },
                confidence: { type: "NUMBER", description: "Confidence score 0-100" },
                warnings: {
                    type: "ARRAY",
                    items: { type: "STRING" }
                },
                quality_flags: {
                    type: "ARRAY",
                    items: {
                        type: "OBJECT",
                        properties: {
                            flag: { type: "STRING" },
                            severity: { type: "STRING", enum: ["low", "medium", "high"] },
                            message: { type: "STRING" }
                        }
                    }
                }
            }
        }
    },
    required: ["integrated_score", "score_breakdown", "executive_verdict", "key_metrics", "strategic_grid", "deepInsights", "suggested_actions"]
};

// ============================================================================
// BENCHMARK SCHEMA
// ============================================================================
const BENCHMARK_SCHEMA = {
    type: "ARRAY",
    description: "List of industry benchmarks found",
    items: {
        type: "OBJECT",
        properties: {
            metric: { type: "STRING", enum: ["CTR", "CPA", "ROAS", "CPM", "CPC"], description: "The metric name" },
            value: { type: "STRING", description: "The numerical value or range (e.g. '1.5-2.0%' or '$15.50')" },
            unit: { type: "STRING", description: "Unit of measurement (%, $, x)" },
            context: { type: "STRING", description: "Brief context like 'E-commerce average' or 'B2B sector'" }
        },
        required: ["metric", "value"]
    }
};

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    geminiApiKey,
    // Tiered model arrays
    EXPERIMENTAL_MODELS,
    STABLE_MODELS,
    V1_FALLBACK_MODEL,
    TEXT_MODELS,
    THINKING_MODEL,
    IMAGE_GEN_MODELS,
    FAST_MODELS,
    MULTIMODAL_MODELS, // Fixed: Export matched models
    // Schema
    ANALYSIS_SCHEMA,
    BENCHMARK_SCHEMA,
    // Legacy constants
    GEMINI_TEXT_MODEL_PRIMARY,
    GEMINI_TEXT_MODEL_FALLBACK,
    PROJECT_ID,
    // Endpoint utilities
    isExperimentalModel,
    getGeminiEndpoint,
    getModelTier,
    // JSON utilities
    extractJsonFromText,
    sanitizeJsonCandidate,
    safeParseJson,
    // Model Hierarchy
    MODEL_HIERARCHY,
    IMAGE_EDIT_MODELS
};
