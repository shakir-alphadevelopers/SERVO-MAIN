// functions/analysis.js
// Central prompt chaining + Gemini call helpers + (optional) legacy endpoints
// Updated to use CHAIN-BASED promptLoader (CHAINS + buildSystemPromptForChain)
// Matches your prompts folder:
// _rules.md, creative_audit.md, creative_detect.md, banner_upgrade.md,
// performance_analysis_core.md + csv_context_overrides.md + meta_context_overrides.md,
// strategy_analysis.md

const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { defineSecret } = require("firebase-functions/params");
const crypto = require("crypto");

const geminiApiKey = defineSecret("GEMINI_API_KEY");
const promptLoader = require("./promptLoader");
const { validateActionCenterResponse, calculateConfidenceScore } = require("./modules/ai/responseValidator");
const { applyAllSafeguards } = require("./modules/ai/safeguardsEngine");

// -----------------------------
// Prompt Mapping (TYPE -> CHAIN KEY)
// -----------------------------
const PROMPT_MAP = {
    creative: "creative_audit",
    detectCreative: "creative_detect",
    csv: "performance_csv",
    meta: "performance_meta",
    strategy: "strategy",
    banner: "banner_upgrade",
    audio: "audio_analysis",
};

// Export map (handy for debugging)
exports.PROMPT_MAP = PROMPT_MAP;

/**
 * Returns a complete system prompt via promptLoader chains.
 * Always returns: { text, metadata }
 */
function getSystemPrompt({ type, extraContext = "", requestId = "internal" }) {
    try {
        const chainKey = PROMPT_MAP[type] || type;

        if (!promptLoader?.CHAINS?.[chainKey]) {
            throw new Error(
                `Invalid prompt type/chainKey: ${String(type)} -> ${String(chainKey)}. Valid: ${Object.keys(
                    promptLoader.CHAINS || {}
                ).join(", ")}`
            );
        }

        const result = promptLoader.buildSystemPromptForChain({ chainKey, extraContext });

        // ✅ Debug logging: show which prompt files were loaded
        logger.info("prompt.chain.loaded", {
            requestId,
            type,
            chainKey,
            filesLoaded: result.metadata?.filesLoaded || []
        });

        return result;
    } catch (e) {
        logger.error("Prompt config error", { requestId, type, error: e.message });
        const safeError = new Error(`Prompt config error: ${e.message}`);
        safeError.statusCode = 500;
        throw safeError;
    }
}

exports.getSystemPrompt = getSystemPrompt;

// -----------------------------
// Helpers: validation
// -----------------------------
function validateImageSize(base64) {
    const maxLen = 5_000_000; // 5MB base64 (rough)
    if (String(base64 || "").length > maxLen) {
        const err = new Error("Image too large (max 5MB base64)");
        err.code = "PAYLOAD_TOO_LARGE";
        throw err;
    }
}

function validateTextSize(text) {
    const maxLen = 8_000_000; // 8MB
    if (String(text || "").length > maxLen) {
        const err = new Error("Text too large (max 8MB)");
        err.code = "PAYLOAD_TOO_LARGE";
        throw err;
    }
}

function truncateCsvRows(csvText, maxRows = 2000) {
    const lines = String(csvText || "").split(/\r?\n/);
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

    if (lines.length <= 1) return { truncatedCsv: csvText, totalRows: 0, usedRows: 0 };

    const header = lines[0];
    const dataLines = lines.slice(1);
    const totalRows = dataLines.length;

    const used = dataLines.slice(0, Math.max(0, maxRows));

    // CRITICAL: Always preserve the LAST row if we truncated, because it might contain the "Total" summary.
    if (dataLines.length > maxRows) {
        used.push(dataLines[dataLines.length - 1]);
    }

    const truncatedCsv = [header, ...used].join("\n");

    return { truncatedCsv, totalRows, usedRows: used.length };
}

exports.validateImageSize = validateImageSize;
exports.validateTextSize = validateTextSize;
exports.truncateCsvRows = truncateCsvRows;

// -----------------------------
// Helpers: JSON parse/repair (LLM-safe)
// -----------------------------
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

function sanitizeJsonCandidate(s) {
    if (!s) return s;

    let out = String(s);

    // remove weird control chars
    out = out.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

    // smart quotes -> normal
    out = out.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

    // remove newlines (we require single-line strings)
    out = out.replace(/\r?\n/g, " ");

    return out.trim();
}

function safeParseJson(rawText) {
    const extracted = extractJsonFromText(rawText) || rawText;
    const candidate = sanitizeJsonCandidate(extracted);

    try {
        return { ok: true, data: JSON.parse(candidate) };
    } catch (e) {
        return {
            ok: false,
            error: e?.message || "JSON parse error",
            rawText,
            candidate,
        };
    }
}

exports.safeParseJson = safeParseJson;

// -----------------------------
// Normalization (Creative Audit)
// -----------------------------
function normalizeCreativeAuditResult(result) {
    if (!result || typeof result !== "object") return result;

    const parseScore = (s) => {
        if (s === "N/A" || s === "n/a" || s === null || s === undefined) return 0;
        const n = parseInt(String(s).replace(/[^0-9]/g, ""), 10);
        return isNaN(n) ? 0 : Math.max(0, Math.min(100, n));
    };

    result.score = parseScore(result.score);

    if (result.pillars && typeof result.pillars === "object") {
        for (const key of Object.keys(result.pillars)) {
            if (result.pillars[key] && typeof result.pillars[key] === "object") {
                result.pillars[key].score = parseScore(result.pillars[key].score);
            }
        }
    }

    if (Array.isArray(result.suggested_edits)) {
        result.suggested_edits = result.suggested_edits
            .map((item) => {
                if (typeof item === "string") {
                    return { edit: item, reason: "", impact: "Medium", effort: "Medium", targets: [] };
                }
                if (item && typeof item === "object") {
                    return {
                        edit: String(item.edit || ""),
                        reason: String(item.reason || ""),
                        impact: String(item.impact || "Medium"),
                        effort: String(item.effort || "Medium"),
                        targets: Array.isArray(item.targets) ? item.targets : [],
                    };
                }
                return null;
            })
            .filter(Boolean);
    } else {
        result.suggested_edits = [];
    }

    return result;
}

exports.normalizeCreativeAuditResult = normalizeCreativeAuditResult;

// -----------------------------
// Gemini core caller (text + multimodal) with fallback
// -----------------------------
const { TEXT_MODELS, MULTIMODAL_MODELS, V1_FALLBACK_MODEL } = require("./modules/ai/helpers");

// -----------------------------
// Gemini core caller (text + multimodal) with fallback
// -----------------------------
const API_VERSION_PRIMARY = "v1beta";
const API_VERSION_FALLBACK = "v1";

// text
const GEMINI_TEXT_MODEL_PRIMARY = TEXT_MODELS[0];  // gemini-3-pro-preview (or latest)
const GEMINI_TEXT_MODEL_FALLBACK = V1_FALLBACK_MODEL; // gemini-1.5-pro (Safety Net)

// image (multimodal)
const GEMINI_IMAGE_MODEL_PRIMARY = MULTIMODAL_MODELS[0]; // gemini-3-pro-preview
const GEMINI_IMAGE_MODEL_FALLBACK = MULTIMODAL_MODELS[2]; // gemini-1.5-pro

function buildGeminiUrl({ apiVersion, model, apiKey }) {
    return `https://generativelanguage.googleapis.com/${apiVersion}/models/${encodeURIComponent(
        model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

function isModelOrVersionNotFound(err) {
    const status = err?.statusCode;
    const msg = err?.details?.error?.message || err?.details?.message || err?.message || "";
    return (
        status === 404 ||
        /not found/i.test(msg) ||
        /NOT_FOUND/i.test(String(err?.details?.error?.status || "")) ||
        /not supported/i.test(msg)
    );
}

async function callGeminiGenerateContent({
    apiKey,
    apiVersion,
    model,
    parts,
    temperature = 0.1,
    maxTokens = 2048,
    responseMimeType = "application/json",
}) {
    const url = buildGeminiUrl({ apiVersion, model, apiKey });

    const body = {
        contents: [{ role: "user", parts }],
        generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            responseMimeType,
        },
    };

    const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    const raw = await r.json().catch(() => ({}));

    if (!r.ok) {
        const msg = raw?.error?.message || raw?.message || "Gemini upstream error";
        const e = new Error(msg);
        e.statusCode = r.status;
        e.details = raw;
        e.model = model;
        e.apiVersion = apiVersion;
        throw e;
    }

    const text =
        raw?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join("\n") || "";

    if (!text) {
        const e = new Error("Empty Gemini response");
        e.model = model;
        e.apiVersion = apiVersion;
        e.raw = raw;
        throw e;
    }

    return text;
}

async function callGeminiWithModelAndVersionFallback({
    apiKey,
    parts,
    models = [GEMINI_TEXT_MODEL_PRIMARY, GEMINI_TEXT_MODEL_FALLBACK],
    apiVersions = [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
    temperature = 0.1,
    maxTokens = 2048,
}) {
    let lastErr = null;

    for (const apiVersion of apiVersions) {
        for (const model of models) {
            try {
                return await callGeminiGenerateContent({
                    apiKey,
                    apiVersion,
                    model,
                    parts,
                    temperature,
                    maxTokens,
                    responseMimeType: "application/json",
                });
            } catch (e) {
                lastErr = e;
                if (!isModelOrVersionNotFound(e)) throw e;

                logger.warn("Gemini retrying with fallback (model/apiVersion)", {
                    triedModel: model,
                    triedApiVersion: apiVersion,
                    statusCode: e.statusCode,
                    message: e.message,
                });
            }
        }
    }

    throw lastErr || new Error("Gemini failed (no attempts succeeded)");
}

async function repairJsonWithGemini({ apiKey, brokenText }) {
    const prompt = `
Fix the following text into a SINGLE valid JSON object.
Output requirements (STRICT):
- Output MUST be a single valid JSON object.
- Do NOT use markdown or code fences.
- Do NOT include any commentary outside JSON.
- Keep all strings single-line (no newline characters).
- If there are unescaped double quotes inside strings, fix them properly.

Text to fix:
${String(brokenText || "").slice(0, 50000)}
`.trim();

    return await callGeminiWithModelAndVersionFallback({
        apiKey,
        parts: [{ text: prompt }],
        models: [GEMINI_TEXT_MODEL_PRIMARY, GEMINI_TEXT_MODEL_FALLBACK],
        apiVersions: [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
        temperature: 0.0,
        maxTokens: 4096,
    });
}

exports.callGeminiWithModelAndVersionFallback = callGeminiWithModelAndVersionFallback;
exports.repairJsonWithGemini = repairJsonWithGemini;

// -----------------------------
// Standard request wrapper (for legacy endpoints)
// -----------------------------
async function handleAnalysisRequest(req, res, { requiredFields, type, runAnalysis, postProcess }) {
    // CORS
    const origin = req.headers.origin || "";
    const allowedOrigins = [
        "https://ad-pilot-delta.vercel.app",
        "http://localhost:5173",
        "http://localhost:3000",
    ];
    res.set("Access-Control-Allow-Origin", allowedOrigins.includes(origin) ? origin : "*");
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const requestId = req.headers["x-request-id"] || crypto.randomUUID();

    try {
        const apiKey = geminiApiKey.value();
        if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY configuration" });

        const body = req.body || {};
        for (const field of requiredFields) {
            if (!body[field]) {
                return res.status(400).json({ error: `Missing required field: ${field}` });
            }
        }

        const rawText = await runAnalysis({ body, apiKey, requestId });

        let parsed = safeParseJson(rawText);
        if (!parsed.ok) {
            const repaired = await repairJsonWithGemini({ apiKey, brokenText: parsed.candidate || rawText });
            parsed = safeParseJson(repaired);
        }

        if (!parsed.ok) {
            return res.status(502).json({
                error: "Gemini returned non-JSON response (repair failed)",
                parseError: parsed.error,
                rawText: parsed.rawText,
            });
        }

        let out = parsed.data;
        if (typeof postProcess === "function") {
            out = postProcess(out);
        }

        return res.status(200).json(out);
    } catch (e) {
        logger.error(`${type} error`, { requestId, error: e.message || String(e), stack: e.stack });
        return res.status(e.statusCode || 500).json({
            error: `${type} failed`,
            message: e.message || String(e),
            details: e.details,
            model: e.model,
            apiVersion: e.apiVersion,
        });
    }
}

// -----------------------------
// OPTIONAL: Legacy endpoints (if you still use them)
// If your frontend uses ONLY index.js endpoints, you can delete everything below.
// Keeping them is safe and won't break index.js usage.
// -----------------------------

exports.analyzeCreative = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 90, memory: "1GiB" },
    (req, res) => {
        handleAnalysisRequest(req, res, {
            requiredFields: ["imageBase64", "mimeType"],
            type: "analyzeCreative",
            postProcess: (data) => normalizeCreativeAuditResult(data),
            runAnalysis: async ({ body, apiKey, requestId }) => {
                const { imageBase64, mimeType, context, language, targetLanguage = "en", market = "Global", audience = "General consumer" } =
                    body;

                validateImageSize(imageBase64);

                const ctx = context || { product: "", audience: "", offer: "" };
                const lang = language === "LV" ? "LV" : "EN";

                const extraContext = `
Language (Draft/Visible): ${lang}
TargetLanguage (Outcome): ${targetLanguage}
Market: ${market}
Audience: ${audience}

Context:
- Product: ${ctx.product || ""}
- Audience (Context): ${ctx.audience || ""}
- Offer: ${ctx.offer || ""}
`.trim();

                const { text: prompt, metadata } = getSystemPrompt({ type: "creative", extraContext, requestId });
                logger.info("prompt.meta", { requestId, ...metadata });

                // multimodal call
                return await callGeminiWithModelAndVersionFallback({
                    apiKey,
                    parts: [
                        { text: prompt },
                        { inlineData: { mimeType: String(mimeType), data: String(imageBase64) } },
                    ],
                    models: [GEMINI_IMAGE_MODEL_PRIMARY, GEMINI_IMAGE_MODEL_FALLBACK],
                    apiVersions: [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
                    temperature: 0.1,
                    maxTokens: 1800,
                });
            },
        });
    }
);

exports.analyzeCsv = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 120, memory: "2GiB" },
    (req, res) => {
        handleAnalysisRequest(req, res, {
            requiredFields: ["csvText", "analysisType"],
            type: "analyzeCsv",
            runAnalysis: async ({ body, apiKey, requestId }) => {
                const { csvText, analysisType, language } = body;

                validateTextSize(csvText);

                const lang = language === "LV" ? "LV" : "EN";
                const { truncatedCsv, totalRows, usedRows } = truncateCsvRows(csvText, 50000);

                const extraContext = `
Language: ${lang}
Analysis Type: ${analysisType}

CSV meta:
- Total rows: ${totalRows}
- Rows visible: ${usedRows}

Data:
${truncatedCsv}
`.trim();

                const { text: prompt, metadata } = getSystemPrompt({ type: "csv", extraContext, requestId });
                logger.info("prompt.meta", { requestId, ...metadata });

                return await callGeminiWithModelAndVersionFallback({
                    apiKey,
                    parts: [{ text: prompt }],
                    models: [GEMINI_TEXT_MODEL_PRIMARY, GEMINI_TEXT_MODEL_FALLBACK],
                    apiVersions: [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
                    temperature: 0.1,
                    maxTokens: 16384,
                });
            },
        });
    }
);

exports.analyzeStrategy = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 90, memory: "1GiB" },
    (req, res) => {
        handleAnalysisRequest(req, res, {
            requiredFields: ["product", "goal"],
            type: "analyzeStrategy",
            runAnalysis: async ({ body, apiKey, requestId }) => {
                const { product, goal, audience, language } = body;
                const lang = language === "LV" ? "LV" : "EN";

                const extraContext = `
Language: ${lang}
Product/Service: ${product}
Goal: ${goal}
Target Audience: ${audience || "General"}
`.trim();

                const { text: prompt, metadata } = getSystemPrompt({ type: "strategy", extraContext, requestId });
                logger.info("prompt.meta", { requestId, ...metadata });

                return await callGeminiWithModelAndVersionFallback({
                    apiKey,
                    parts: [{ text: prompt }],
                    models: [GEMINI_TEXT_MODEL_PRIMARY, GEMINI_TEXT_MODEL_FALLBACK],
                    apiVersions: [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
                    temperature: 0.1,
                    maxTokens: 16384,
                });
            },
        });
    }
);



exports.analyzeMeta = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 120, memory: "1GiB" },
    (req, res) => {
        handleAnalysisRequest(req, res, {
            requiredFields: ["adData"],
            type: "analyzeMeta",
            // V3 Validation Integration
            postProcess: (data) => {
                // 1. Validate response
                const validation = validateActionCenterResponse(data);

                // 2. Apply fallbacks and enrich actions
                if (data.suggested_actions && Array.isArray(data.suggested_actions)) {
                    data.suggested_actions = data.suggested_actions.map((action, index) => {
                        const issues = [];

                        // Fallback: context
                        if (!action.context || !action.context.ad_account_id) {
                            issues.push('Applied context fallback');
                            action.context = action.context || {};
                            action.context.ad_account_id = 'MISSING_REQUIRES_FRONTEND_INJECTION'; // Will be filled by frontend or requestContext if passed
                            action.context.campaign_id = action.context.campaign_id || action.target?.campaign_id || 'unknown';
                            action.context.campaign_name = action.context.campaign_name || action.target?.campaign_name || 'Unknown';
                            action.context.budget_level = action.context.budget_level || 'campaign';
                            action.context.budget_optimization = action.context.budget_optimization || 'CBO';
                            action.context.learning_phase_status = action.context.learning_phase_status || 'COMPLETED';
                        }

                        // Fallback: confidence
                        if (!action.confidence || typeof action.confidence.score !== 'number') {
                            issues.push('Applied confidence fallback');
                            const calculatedConfidence = calculateConfidenceScore(action.metrics_evidence?.data_quality);
                            action.confidence = {
                                score: calculatedConfidence.score,
                                level: calculatedConfidence.level,
                                reasoning: 'Confidence calculated from available data',
                                data_quality: action.metrics_evidence?.data_quality || {}
                            };
                        }

                        // Fallback: metrics_evidence
                        if (!action.metrics_evidence || !action.metrics_evidence.primary_metric) {
                            issues.push('Applied metrics_evidence fallback');
                            action.metrics_evidence = action.metrics_evidence || {};
                            action.metrics_evidence.primary_metric = action.metrics_evidence.primary_metric || {
                                name: 'Performance',
                                value: 0,
                                unit: '',
                                trend: 'flat'
                            };
                            action.metrics_evidence.time_period = action.metrics_evidence.time_period || 'Recent';
                        }

                        // Fallback: impact_prediction
                        if (!action.impact_prediction) {
                            issues.push('Applied impact_prediction fallback');
                            action.impact_prediction = {
                                expected_outcome: 'Impact to be determined',
                                risk_level: 'MEDIUM',
                                time_to_impact_days: '7-14'
                            };
                        }

                        // Fallback: params for budget actions
                        if (action.type === 'ADJUST_BUDGET' && action.params) {
                            if (!action.params.min_budget && action.params.current_budget) {
                                action.params.min_budget = Math.round(action.params.current_budget * 0.5);
                            }
                            if (!action.params.max_budget && action.params.current_budget) {
                                action.params.max_budget = Math.round(action.params.current_budget * 2);
                            }
                            if (!action.params.currency) {
                                action.params.currency = 'EUR';
                            }
                            // Calculate change_percent if missing
                            if (!action.params.change_percent && action.params.current_budget && action.params.new_budget) {
                                action.params.change_percent = Math.round(
                                    ((action.params.new_budget - action.params.current_budget) / action.params.current_budget) * 100
                                );
                            }
                        }

                        // Track fallbacks applied
                        if (issues.length > 0) {
                            action._fallbacks_applied = issues;
                        }

                        return action;
                    });
                }

                // 3. Apply safeguards
                // Note: We don't have requestContext easily available here in current pattern without refactoring,
                // so we pass empty object for now. The critical safeguards rely on action content itself.
                data = applyAllSafeguards(data, {});

                // 4. Ensure strategic_to_actions_map exists
                if (!data.strategic_to_actions_map) {
                    data.strategic_to_actions_map = {};

                    if (data.suggested_actions) {
                        data.suggested_actions.forEach(action => {
                            if (action.strategic_action_id) {
                                const key = action.strategic_action_id;
                                if (!data.strategic_to_actions_map[key]) {
                                    data.strategic_to_actions_map[key] = [];
                                }
                                data.strategic_to_actions_map[key].push(action.id);
                            }
                        });
                    }
                }

                // 5. Attach validation metadata
                data._validation = {
                    success: validation.success,
                    issues: validation.issues || [],
                    total_actions: data.suggested_actions?.length || 0,
                    valid_actions: validation.validActions || 0,
                    fallbacks_applied: data.suggested_actions?.filter(a => a._fallbacks_applied).length || 0,
                    blocked_actions: data.suggested_actions?.filter(a => a.safeguards?.blocked).length || 0
                };

                // 6. Log for debugging
                if (!validation.success || data._validation.fallbacks_applied > 0) {
                    logger.warn("Action Center V3 Validation", data._validation);
                }

                return data;
            },
            runAnalysis: async ({ body, apiKey, requestId }) => {
                const { adData, timeRange, language } = body;
                const lang = language === "LV" ? "LV" : "EN";

                let dataStr = typeof adData === "string" ? adData : JSON.stringify(adData);
                if (dataStr.length > 50000) dataStr = dataStr.slice(0, 50000) + "...(truncated)";

                const extraContext = `
Language: ${lang}
Time Range: ${timeRange || "Recent"}

Ad Data:
${dataStr}
`.trim();

                const { text: prompt, metadata } = getSystemPrompt({ type: "meta", extraContext, requestId });
                logger.info("prompt.meta", { requestId, ...metadata });

                return await callGeminiWithModelAndVersionFallback({
                    apiKey,
                    parts: [{ text: prompt }],
                    models: [GEMINI_TEXT_MODEL_PRIMARY, GEMINI_TEXT_MODEL_FALLBACK],
                    apiVersions: [API_VERSION_PRIMARY, API_VERSION_FALLBACK],
                    temperature: 0.1,
                    maxTokens: 16384,
                });
            },
        });
    }
);
