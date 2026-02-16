// backend/functions/modules/ai/simulation.js
// Strategy Simulation Endpoint - AI-Powered Marketing Strategy Architect
// FEATURES: Smart Search, Two-Phase Generation (Research -> Strategy)

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const fs = require("fs");
const path = require("path");
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { geminiApiKey, safeParseJson, EXPERIMENTAL_MODELS } = require("./helpers");
const { learnFromAnalysis, getAnalysisContext } = require("./memoryService");

const fetchFn =
    globalThis.fetch ||
    (async (...args) => {
        const mod = await import("node-fetch");
        return mod.default(...args);
    });

/**
 * Load strategy analysis prompt from file
 */
function loadStrategyPrompt() {
    const promptPath = path.join(__dirname, "../../prompts/strategy_analysis.md");
    try {
        return fs.readFileSync(promptPath, "utf8");
    } catch (e) {
        logger.error("Failed to load strategy prompt", { error: e.message });
        return null;
    }
}

/**
 * Helper: Smart Industry Detection
 */
function detectIndustry(inputs) {
    const product = (inputs.product || "").toLowerCase();
    const businessType = inputs.businessType;

    if (product.includes('saas') || product.includes('software') || product.includes('platform')) {
        return { category: 'B2B SaaS', vertical: 'Technology' };
    }
    if (product.includes('real estate') || product.includes('realtor') || product.includes('property')) {
        return { category: 'Real Estate', vertical: 'Services' };
    }
    if (product.includes('course') || product.includes('coaching') || product.includes('training')) {
        return { category: 'Education & Coaching', vertical: 'Info Product' };
    }
    if (product.includes('skincare') || product.includes('beauty') || product.includes('cosmetics')) {
        return { category: 'Beauty & Personal Care', vertical: 'E-commerce' };
    }
    if (product.includes('fashion') || product.includes('clothing') || product.includes('apparel')) {
        return { category: 'Fashion & Apparel', vertical: 'E-commerce' };
    }

    // Business Type Fallbacks
    if (businessType === 'Lead Generation') {
        return { category: 'Professional Services', vertical: 'Services' };
    }
    if (businessType === 'Local Business') {
        return { category: 'Local Retail/Service', vertical: 'Local' };
    }
    if (businessType === 'App') {
        return { category: 'Mobile App', vertical: 'Technology' };
    }

    return { category: 'General E-commerce', vertical: 'Retail' };
}

/**
 * Helper: Generate targeted search queries based on inputs
 */
function generateSearchQueries(inputs, industryProfile) {
    const location = inputs.location && inputs.location !== 'Not sure' ? inputs.location : 'Global';
    const category = industryProfile.category;
    const year = new Date().getFullYear();

    const queries = [
        // 1. Cost Benchmarks (Critical)
        `Meta Ads CPM ${location} ${year} ${category}`,
        `Google Ads CPC ${category} benchmarks ${location} ${year}`,
        `average customer acquisition cost ${category} ${location}`,

        // 2. Performance Benchmarks
        `average conversion rate ${category} e-commerce ${year}`,
        `${category} typical ROAS benchmarks ${year}`,

        // 3. Trends & Competitors
        `top ${category} marketing trends ${year}`,
        `major ${category} competitors in ${location}`
    ];

    return queries;
}

/**
 * PHASE 1: EXECUTE MARKET RESEARCH
 * Uses Gemini with Google Search tool to gather real data
 */
async function conductMarketResearch(apiKey, inputs, language, requestId) {
    try {
        const industryProfile = detectIndustry(inputs);
        const queries = generateSearchQueries(inputs, industryProfile);

        logger.info("simulation.research_phase_start", { requestId, queries });

        const researchPrompt = `
ROLE: Senior Market Research Analyst
TASK: Research specific marketing benchmarks for a client.

CLIENT CONTEXT:
- Industry: ${industryProfile.category} (${industryProfile.vertical})
- Product: ${inputs.product}
- Location: ${inputs.location}
- Business Model: ${inputs.businessType}

REQUIRED DATA POINTS (Search for these):
1. Current advertising costs (CPM, CPC) for Meta & Google in ${inputs.location} for ${industryProfile.category}.
2. Average Customer Acquisition Cost (CPA/CAC) benchmarks.
3. Typical ROAS (Return on Ad Spend) targets.
4. Key market trends for ${new Date().getFullYear()}.
5. Identify 2-3 major competitors or similar brands in this space.

OUTPUT FORMAT:
Provide a concise summary of findings including numbers. List sources.
LANGUAGE: ${language === 'LV' ? 'Latvian' : 'English'}
`;

        // Call Gemini with Search Tool
        const model = EXPERIMENTAL_MODELS[0]; // gemini-2.0-flash-exp supports search
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const body = {
            contents: [{ role: "user", parts: [{ text: researchPrompt }] }],
            tools: [{ googleSearch: {} }], // ✅ ENABLE SMART SEARCH
            generationConfig: {
                temperature: 0.4, // Lower temp for factual research
                maxOutputTokens: 2048
            }
        };

        const r = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const raw = await r.json();

        if (!r.ok) {
            logger.warn("simulation.research_failed", { requestId, error: raw });
            return { findings: "Market research unavailable. Using general best practices.", sources: [] };
        }

        // Extract text and sources
        const findings = raw?.candidates?.[0]?.content?.parts?.map(p => p.text).join("\n") || "";

        // Extract grounding metadata (Sources)
        let sources = [];
        if (raw?.candidates?.[0]?.groundingMetadata?.groundingChunks) {
            sources = raw.candidates[0].groundingMetadata.groundingChunks
                .filter(c => c.web?.title && c.web?.uri)
                .map(c => ({
                    title: c.web.title,
                    uri: c.web.uri
                }));
        }

        logger.info("simulation.research_success", { requestId, sourceCount: sources.length });
        return { findings, sources, industryProfile };

    } catch (e) {
        logger.error("simulation.research_error", { requestId, error: e.message });
        return { findings: "Market research skipped due to error. Using internal knowledge base.", sources: [] };
    }
}

/**
 * Build combined context (Inputs + Research)
 */
function buildStrategyContext(inputs, language, researchData) {
    const { findings, industryProfile } = researchData;

    const {
        product,
        location,
        businessType,
        goal,
        urgency,
        customerProfile,
        offer,
        avgPrice,
        budget,
        expectedResults,
        experience
    } = inputs;

    return `
# SIMULATION INPUTS

## Business Context
- **Industry Category**: ${industryProfile?.category || "General"}
- **Product/Service**: ${product || "Not specified"}
- **Location/Market**: ${location || "Global"}
- **Business Model**: ${businessType || "Not specified"}

## Strategic Objectives
- **Primary Goal**: ${goal || "Not specified"}
- **Growth Horizon**: ${urgency || "Balanced"}

## Audience & Economics
- **Ideal Customer**: ${customerProfile || "Not specified"}
- **Main Offer**: ${offer || "Not specified"}
- **Average Price**: ${avgPrice || "Not specified"}

## Budget & Expectations
- **Monthly Budget**: €${budget || 0}
- **Expected Results**: ${expectedResults || "Not specified"}
- **Experience Level**: ${experience || "No"}

## REAL-TIME MARKET INTELLIGENCE (FROM SEARCH)
${findings || "No specific market data available. Use general industry benchmarks."}

## Output Requirements
- **Language**: ${language === "LV" ? "Latvian" : "English"}
- **Format**: Structured JSON following SimulationResult schema
- **Include**: Market intelligence, channel breakdown, forecast scenarios, creative strategy, and 4-week roadmap

---

IMPORTANT: Generate a comprehensive marketing strategy. 
1. USE THE RESEARCH DATA provided above to ground your CPC/CPM/CPA estimates. 
2. Reference specific competitors or trends found in the research.
3. Be realistic about budget vs goals (${budget} vs ${expectedResults}).
`;
}

/**
 * Generate synthetic forecast data for visualization
 */
function generateSyntheticData(inputs, forecast) {
    const weeks = 4;
    const data = [];

    // Parse forecast values
    const expectedConversions = parseInt(forecast.expected.conversions) || 0;
    const expectedCPA = parseFloat(forecast.expected.cpa.replace(/[^0-9.]/g, '')) || 0;

    // Generate weekly projections with realistic variance
    for (let week = 1; week <= weeks; week++) {
        const weeklyBudget = inputs.budget / weeks;
        const learningCurve = Math.min(1, 0.5 + (week * 0.15)); // Ramp up over time
        const variance = 0.85 + (Math.random() * 0.3); // ±15% variance

        const weeklyConversions = Math.round((expectedConversions / weeks) * learningCurve * variance);
        const weeklyCPA = expectedCPA * (1 / learningCurve) * variance;

        data.push({
            week: `Week ${week}`,
            spend: Math.round(weeklyBudget * 100) / 100,
            conversions: weeklyConversions,
            cpa: Math.round(weeklyCPA * 100) / 100,
            impressions: Math.round(weeklyBudget * (1000 / 8)), // Assume €8 CPM
            clicks: Math.round(weeklyBudget * (1000 / 8) * 0.02), // Assume 2% CTR
            ctr: 2.0,
            roas: inputs.avgPrice ? Math.round((weeklyConversions * parseFloat(inputs.avgPrice.replace(/[^0-9.]/g, ''))) / weeklyBudget * 100) / 100 : 0
        });
    }

    return data;
}

/**
 * Define JSON schema for SimulationResult
 */
function getSimulationSchema() {
    return {
        type: "object",
        properties: {
            executive_summary: {
                type: "object",
                properties: {
                    headline: { type: "string", description: "Compelling strategic headline" },
                    summary: { type: "string", description: "2-3 sentence strategic summary" },
                    strategic_verdict: { type: "string", description: "Clear strategic direction" },
                    expected_outcome_summary: { type: "string", description: "Expected results summary" },
                    recommended_mix: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                channel: { type: "string" },
                                priority: { type: "number" },
                                role: { type: "string" }
                            },
                            required: ["channel", "priority", "role"]
                        }
                    }
                },
                required: ["headline", "summary", "strategic_verdict", "expected_outcome_summary", "recommended_mix"]
            },
            market_intelligence: {
                type: "object",
                properties: {
                    search_demand: { type: "string" },
                    search_demand_rating: { type: "string", enum: ["Low", "Medium", "High"] },
                    search_intent_split: {
                        type: "object",
                        properties: {
                            high: { type: "number" },
                            mid: { type: "number" },
                            info: { type: "number" }
                        },
                        required: ["high", "mid", "info"]
                    },
                    seasonality: { type: "string" },
                    competition_level: { type: "string" },
                    interpretation: { type: "string" },
                    implication: { type: "string" },
                    benchmarks: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                name: { type: "string" },
                                value: { type: "string" },
                                context: { type: "string" }
                            },
                            required: ["name", "value", "context"]
                        }
                    },
                    confidence_indicator: { type: "string" }
                },
                required: ["search_demand", "search_demand_rating", "search_intent_split", "seasonality", "competition_level", "interpretation", "implication", "benchmarks", "confidence_indicator"]
            },
            strategic_approach: {
                type: "object",
                properties: {
                    logic: { type: "string" },
                    funnel_split_justification: { type: "string" },
                    dynamic_adjustment_scenario: { type: "string" },
                    risk_mitigation: { type: "string" },
                    funnel_balance: { type: "string" },
                    confidence_score: { type: "string" }
                },
                required: ["logic", "funnel_split_justification", "dynamic_adjustment_scenario", "risk_mitigation", "funnel_balance", "confidence_score"]
            },
            channel_breakdown: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        channel_name: { type: "string" },
                        budget_share: { type: "string" },
                        role_in_funnel: { type: "string" },
                        strategy: { type: "string" },
                        primary_kpi: { type: "string" },
                        key_risk: { type: "string" },
                        success_30d: { type: "string" }
                    },
                    required: ["channel_name", "budget_share", "role_in_funnel", "strategy", "primary_kpi", "key_risk", "success_30d"]
                }
            },
            forecast: {
                type: "object",
                properties: {
                    conservative: {
                        type: "object",
                        properties: {
                            conversions: { type: "string" },
                            cpa: { type: "string" },
                            roas: { type: "string" },
                            logic: { type: "string" },
                            driver: { type: "string" }
                        },
                        required: ["conversions", "cpa", "roas", "logic", "driver"]
                    },
                    expected: {
                        type: "object",
                        properties: {
                            conversions: { type: "string" },
                            cpa: { type: "string" },
                            roas: { type: "string" },
                            logic: { type: "string" },
                            driver: { type: "string" }
                        },
                        required: ["conversions", "cpa", "roas", "logic", "driver"]
                    },
                    optimistic: {
                        type: "object",
                        properties: {
                            conversions: { type: "string" },
                            cpa: { type: "string" },
                            roas: { type: "string" },
                            logic: { type: "string" },
                            driver: { type: "string" }
                        },
                        required: ["conversions", "cpa", "roas", "logic", "driver"]
                    }
                },
                required: ["conservative", "expected", "optimistic"]
            },
            creative_strategy: {
                type: "object",
                properties: {
                    value_props: {
                        type: "array",
                        items: { type: "string" }
                    },
                    messaging_by_funnel: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                stage: { type: "string" },
                                angle: { type: "string" },
                                platform_context: { type: "string" }
                            },
                            required: ["stage", "angle", "platform_context"]
                        }
                    },
                    anti_messaging: {
                        type: "array",
                        items: { type: "string" }
                    },
                    visual_direction: { type: "string" }
                },
                required: ["value_props", "messaging_by_funnel", "anti_messaging", "visual_direction"]
            },
            roadmap: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        week: { type: "number" },
                        title: { type: "string" },
                        tasks: {
                            type: "array",
                            items: { type: "string" }
                        },
                        success_criteria: { type: "string" },
                        decision_gate: { type: "string" }
                    },
                    required: ["week", "title", "tasks", "success_criteria"]
                }
            }
        },
        required: ["executive_summary", "market_intelligence", "strategic_approach", "channel_breakdown", "forecast", "creative_strategy", "roadmap"]
    };
}

/**
 * Main simulation endpoint
 */
exports.geminiSimulate = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 120, memory: "1GiB" }, // Increased timeout to 120s for Two-Phase
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const requestId = req.headers["x-request-id"] || crypto.randomUUID();

        try {
            const { uid, workspaceId, inputs, language = "ENG" } = req.body || {};

            if (!uid || !workspaceId) {
                return res.status(400).json({ error: "Missing uid or workspaceId" });
            }

            if (!inputs) {
                return res.status(400).json({ error: "Missing simulation inputs" });
            }

            // Consume credit
            try {
                await consumeCredit(uid, workspaceId);
            } catch (e) {
                return handleConsumptionError(e, res);
            }

            const apiKey = geminiApiKey.value();
            if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

            logger.info("simulation.start", {
                requestId,
                businessType: inputs.businessType,
                goal: inputs.goal,
                language
            });

            // ==========================================
            // PHASE 1: MARKET RESEARCH (Smart Search)
            // ==========================================
            const researchData = await conductMarketResearch(apiKey, inputs, language, requestId);

            // ==========================================
            // PHASE 2: STRATEGY GENERATION
            // ==========================================

            // Retrieve Learning Context
            let learningContext = "";
            try {
                const learningResult = await getAnalysisContext({
                    apiKey,
                    userId: uid,
                    workspaceId,
                    analysisType: 'strategy',
                    query: `${inputs.businessType} ${inputs.product}`
                });
                learningContext = learningResult.contextString;
            } catch (err) {
                logger.warn("simulation.learning_context.failed", { error: err.message });
            }

            // Load strategy prompt
            const strategyPrompt = loadStrategyPrompt();
            if (!strategyPrompt) {
                return res.status(500).json({ error: "Strategy prompt not found" });
            }

            // Build context (INJECTING RESEARCH + LEARNING)
            const fullPrompt = `${strategyPrompt}
            
            ${buildStrategyContext(inputs, language, researchData)}
            
            # USER & BRAND LEARNING CONTEXT
            ${learningContext}
            `;

            // Call Gemini with structured output
            const model = EXPERIMENTAL_MODELS[0]; // gemini-2.0-flash-exp
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

            const body = {
                contents: [
                    {
                        role: "user",
                        parts: [{ text: fullPrompt }]
                    }
                ],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 8192,
                    responseMimeType: "application/json",
                    responseSchema: getSimulationSchema()
                }
            };

            logger.info("simulation.generating_strategy", { requestId, model });

            const r = await fetchFn(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            const raw = await r.json().catch(() => ({}));
            if (!r.ok) {
                logger.error("simulation.gemini_error", { requestId, response: raw });
                return res.status(r.status || 500).json({ error: "Gemini upstream error", details: raw });
            }

            const text =
                raw?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join("\n") || "";

            if (!text) {
                return res.status(502).json({ error: "Empty Gemini response", raw });
            }

            let parsed = safeParseJson(text);
            if (!parsed.ok) {
                return res.status(502).json({
                    error: "Invalid JSON response from Gemini",
                    parseError: parsed.error,
                    rawText: text.substring(0, 500)
                });
            }

            const result = parsed.data;

            // Generate synthetic data for visualization
            result.syntheticData = generateSyntheticData(inputs, result.forecast);

            // Add grounding sources from RESEARCH PHASE
            result.sources = researchData.sources || [];

            logger.info("simulation.success", {
                requestId,
                hasResearch: !!researchData.findings,
                sourceCount: result.sources.length
            });

            // Auto-Learning Loop
            try {
                await learnFromAnalysis({
                    apiKey,
                    userId: uid,
                    workspaceId,
                    analysisType: 'strategy',
                    analysisResult: result,
                    inputContext: {
                        name: `${inputs.product} Strategy`,
                        businessType: inputs.businessType
                    },
                    score: result.strategic_approach ? 85 : 0 // Default high score if successful
                });
            } catch (err) {
                logger.warn("simulation.learning.failed", { error: err.message });
            }

            return res.status(200).json(result);
        } catch (e) {
            logger.error("simulation.error", {
                requestId,
                error: e.message || String(e),
                stack: e.stack
            });
            return res.status(500).json({
                error: "Strategy simulation failed",
                message: e?.message || String(e)
            });
        }
    }
);
