// backend/functions/modules/ai/gemini.js
// Gemini API call utilities - ROBUST TIERED MODEL FALLBACK SYSTEM
// 
// PHILOSOPHY:
// - Beta/alpha models are PERFORMANCE ENHANCERS, not system dependencies
// - v1 fallback is the GUARANTEED safety net
// - No single model failure should terminate the analysis flow

const logger = require("firebase-functions/logger");
const {
    TEXT_MODELS,
    IMAGE_GEN_MODELS,
    IMAGE_EDIT_MODELS,
    MULTIMODAL_MODELS,
    FAST_MODELS,
    STABLE_MODELS, // Added missing import
    V1_FALLBACK_MODEL,
    isExperimentalModel,
    getGeminiEndpoint,
    getModelTier
} = require("./helpers");

// Fetch fallback - use native fetch (Node 18+) or node-fetch polyfill
const fetchFn =
    globalThis.fetch ||
    (async (...args) => {
        const mod = await import("node-fetch");
        return mod.default(...args);
    });

/**
 * Retry a function with exponential backoff on 429 errors
 * @param {Function} fn - Async function to retry
 * @param {number} retries - Max retries (default 3)
 * @param {number} delay - Initial delay in ms (default 2000)
 */
async function withRetry(fn, retries = 3, delay = 2000) {
    let attempt = 0;
    while (attempt <= retries) {
        try {
            return await fn();
        } catch (e) {
            // Check for 429 (Rate Limit) or 503 (Service Unavailable)
            const isRateLimit = e.message.includes("429") || (e.status === 429);
            const isServiceUnavailable = e.message.includes("503") || (e.status === 503);

            if ((isRateLimit || isServiceUnavailable) && attempt < retries) {
                // JITTERED backoff: base * 2^attempt + random(0-1000ms)
                // Prevents thundering herd on API limits
                const backoff = delay * Math.pow(2, attempt) + Math.random() * 1000;

                logger.warn(`gemini.retry`, {
                    attempt: attempt + 1,
                    backoff: Math.round(backoff),
                    error: e.message
                });

                await new Promise(r => setTimeout(r, backoff));
                attempt++;
            } else {
                throw e;
            }
        }
    }
}

// ============================================================================
// RESPONSE VALIDATION
// ============================================================================

/**
 * Validate Gemini API response for completeness and correctness
 * @param {Response} response - Fetch response object
 * @param {Object} raw - Parsed JSON response
 * @returns {Object} Validation result with valid flag and reason/text
 */
function validateGeminiResponse(response, raw) {
    // Check HTTP status
    if (!response.ok) {
        return {
            valid: false,
            reason: `HTTP ${response.status}`,
            details: JSON.stringify(raw).slice(0, 200)
        };
    }

    // Check for candidates array
    if (!raw?.candidates?.length) {
        return {
            valid: false,
            reason: 'No candidates in response',
            details: 'Response missing candidates array'
        };
    }

    // Check for content parts
    const parts = raw.candidates[0]?.content?.parts;
    if (!parts || !parts.length) {
        return {
            valid: false,
            reason: 'No content parts in response',
            details: 'Candidate missing content.parts'
        };
    }

    // Extract text
    const text = parts.map(p => p.text).filter(Boolean).join('\n');

    // Check for meaningful content (not just whitespace)
    if (!text || text.trim().length < 10) {
        return {
            valid: false,
            reason: 'Empty or too short response',
            details: `Response length: ${text?.length || 0}`
        };
    }

    // Check finish reason (STOP is normal, others may indicate issues)
    const finishReason = raw.candidates[0]?.finishReason;
    if (finishReason && !['STOP', 'MAX_TOKENS'].includes(finishReason)) {
        return {
            valid: false,
            reason: `Abnormal finish reason: ${finishReason}`,
            details: finishReason
        };
    }

    // Check for safety blocks
    if (raw.candidates[0]?.safetyRatings?.some(r => r.blocked)) {
        return {
            valid: false,
            reason: 'Response blocked by safety filters',
            details: 'Content flagged by safety system'
        };
    }

    return { valid: true, text, finishReason };
}

// ============================================================================
// CORE API CALL FUNCTION
// ============================================================================

/**
 * Make a single Gemini API call
 * @param {Object} params - Call parameters
 * @returns {Promise<Object>} Result with success flag and text/error
 */
async function callGeminiSingle(params) {
    const { apiKey, model, prompt, temperature, maxTokens, forceV1 = false, systemInstruction, responseSchema, fileData, cachedContent, tools } = params;

    const url = getGeminiEndpoint(model, apiKey, forceV1);
    const tierInfo = getModelTier(model);

    const body = {
        contents: [
            {
                role: "user",
                parts: [
                    fileData ? { fileData: { fileUri: fileData.fileUri, mimeType: fileData.mimeType } } : null,
                    { text: prompt }
                ].filter(Boolean)
            }
        ],
        generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            responseMimeType: "application/json",
            ...(responseSchema ? { responseSchema } : {}) // Add schema if provided
        },
        ...(cachedContent ? { cachedContent } : {}), // Add cache reference if provided
        ...(tools ? { tools } : {}), // Add tools (e.g. googleSearch) if provided
        safetySettings: [
            { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
            { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
            { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
            { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
        ]
    };

    // Best Practice: Use system_instruction if provided (Gemini 1.5+)
    // NOTE: If using cachedContent, system_instruction is usually baked into the cache, 
    // but can be overridden/added depending on API version. 
    // For now, we only add it if NOT using cache or if explicitly required.
    if (params.systemInstruction && !cachedContent) {
        body.system_instruction = {
            parts: [{ text: params.systemInstruction }]
        };
    }

    const response = await withRetry(async () => {
        const r = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        // Manually throw if 429/503 for retry logic to catch it
        if (r.status === 429 || r.status === 503) {
            const txt = await r.text();
            const err = new Error(`HTTP ${r.status}: ${txt}`);
            err.status = r.status;
            throw err;
        }

        return r;
    }, 3, 2000); // 3 retries, starting at 2s delay

    const raw = await response.json().catch(() => ({}));
    const validation = validateGeminiResponse(response, raw);

    return {
        model,
        tier: tierInfo,
        forceV1,
        ...validation
    };
}

// ============================================================================
// TIERED FALLBACK WITH GUARANTEED V1
// ============================================================================

/**
 * Call Gemini API for text analysis with tiered fallback
 * Tries models in order: experimental → stable → guaranteed v1
 * 
 * @param {Object} params - API call parameters
 * @returns {Promise<string>} Response text
 */
async function callGeminiTextAnalysisWithFallback(params) {
    const {
        apiKey,
        prompt,
        temperature = 0.1,
        maxTokens = 8192,
        models = TEXT_MODELS,
        systemInstruction = null, // Optional system instruction
        responseSchema = null,    // Optional JSON schema
        fileData = null,          // Optional file data { fileUri, mimeType }
        cachedContent = null,     // Optional cached content name
        tools = null              // Optional tools (e.g. googleSearch)
    } = params;

    const errors = [];
    let lastSuccessfulModel = null;

    // PHASE 1: Try all tiered models (experimental → stable)
    for (let i = 0; i < models.length; i++) {
        const model = models[i];
        const tierInfo = getModelTier(model);

        try {
            logger.info("gemini.attempt", {
                model,
                tier: tierInfo.tier,
                tierName: tierInfo.name,
                apiVersion: tierInfo.apiVersion,
                attempt: i + 1,
                totalModels: models.length
            });

            const result = await callGeminiSingle({
                apiKey,
                model,
                prompt,
                temperature,
                maxTokens,
                forceV1: false,
                systemInstruction,
                forceV1: false,
                systemInstruction,
                responseSchema,
                fileData,
                cachedContent,
                tools
            });

            if (result.valid) {
                logger.info("gemini.success", {
                    model,
                    tier: tierInfo.tier,
                    tierName: tierInfo.name,
                    responseLength: result.text.length,
                    finishReason: result.finishReason
                });
                return result.text;
            } else {
                const errMsg = `Model ${model} (${tierInfo.name}) -> ${result.reason}`;
                errors.push(errMsg);
                logger.warn("gemini.fallback", {
                    failedModel: model,
                    tier: tierInfo.tier,
                    reason: result.reason,
                    details: result.details,
                    nextModel: models[i + 1] || 'v1-guaranteed'
                });
            }
        } catch (e) {
            const errMsg = `Model ${model} (${tierInfo.name}) -> Error: ${e?.message || String(e)}`;
            errors.push(errMsg);
            logger.warn("gemini.error", {
                model,
                tier: tierInfo.tier,
                error: e?.message,
                nextModel: models[i + 1] || 'v1-guaranteed'
            });
        }
    }

    // PHASE 2: GUARANTEED V1 FALLBACK
    // This is the ultimate safety net - uses v1 endpoint (not v1beta)
    logger.warn("gemini.allTiersFailed", {
        attemptedModels: models.length,
        errors: errors.slice(0, 3) // Log first 3 errors
    });

    try {
        logger.info("gemini.v1Fallback.attempting", {
            model: V1_FALLBACK_MODEL,
            apiVersion: 'v1',
            message: 'Using guaranteed v1 endpoint as final fallback'
        });

        const result = await callGeminiSingle({
            apiKey,
            model: V1_FALLBACK_MODEL,
            prompt,
            temperature,
            maxTokens,
            forceV1: true,  // CRITICAL: Force v1 endpoint
            systemInstruction,
            responseSchema,
            fileData,
            cachedContent,
            tools
        });

        if (result.valid) {
            logger.info("gemini.v1Fallback.success", {
                model: V1_FALLBACK_MODEL,
                responseLength: result.text.length,
                message: 'V1 fallback succeeded - crisis averted'
            });
            return result.text;
        } else {
            errors.push(`V1 Fallback ${V1_FALLBACK_MODEL} -> ${result.reason}`);
        }
    } catch (e) {
        errors.push(`V1 Fallback Error: ${e?.message}`);
        logger.error("gemini.v1Fallback.failed", {
            error: e?.message,
            message: 'Even v1 fallback failed - infrastructure issue likely'
        });
    }

    // ALL MODELS INCLUDING V1 FALLBACK FAILED
    // This should only happen during true infrastructure outages
    const err = new Error("All Gemini models failed including v1 fallback: " + errors.join(" | "));
    err.details = errors;
    err.isInfrastructureError = true;
    throw err;
}

// ============================================================================
// MULTIMODAL ANALYSIS
// ============================================================================

/**
 * Call Gemini for multimodal analysis (image + text input)
 * Uses tiered fallback with v1 guaranteed
 */
async function callGeminiMultimodalAnalysis(params) {
    const {
        apiKey,
        prompt,
        imageBase64,
        mimeType,
        temperature = 0.1,
        maxTokens = 8192
    } = params;

    const errors = [];

    // Try all multimodal models
    for (let i = 0; i < MULTIMODAL_MODELS.length; i++) {
        const model = MULTIMODAL_MODELS[i];
        const tierInfo = getModelTier(model);

        try {
            logger.info("gemini.multimodal.attempt", {
                model,
                tier: tierInfo.tier,
                tierName: tierInfo.name
            });

            const url = getGeminiEndpoint(model, apiKey, false);

            const body = {
                contents: [
                    {
                        role: "user",
                        parts: [
                            { text: prompt },
                            { inlineData: { mimeType: String(mimeType), data: String(imageBase64) } }
                        ]
                    }
                ],
                generationConfig: {
                    temperature,
                    maxOutputTokens: maxTokens,
                    responseMimeType: "application/json"
                }
            };

            const response = await fetchFn(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            const raw = await response.json().catch(() => ({}));
            const validation = validateGeminiResponse(response, raw);

            if (validation.valid) {
                logger.info("gemini.multimodal.success", {
                    model,
                    tier: tierInfo.tier,
                    responseLength: validation.text.length
                });
                return validation.text;
            } else {
                errors.push(`${model} -> ${validation.reason}`);
                logger.warn("gemini.multimodal.fallback", {
                    model,
                    reason: validation.reason
                });
            }
        } catch (e) {
            errors.push(`${model} -> ${e?.message}`);
            logger.warn("gemini.multimodal.error", { model, error: e?.message });
        }
    }

    // V1 Fallback for multimodal
    try {
        logger.info("gemini.multimodal.v1Fallback", { model: V1_FALLBACK_MODEL });

        const url = getGeminiEndpoint(V1_FALLBACK_MODEL, apiKey, true);

        const body = {
            contents: [
                {
                    role: "user",
                    parts: [
                        { text: prompt },
                        { inlineData: { mimeType: String(mimeType), data: String(imageBase64) } }
                    ]
                }
            ],
            generationConfig: {
                temperature,
                maxOutputTokens: maxTokens,
                responseMimeType: "application/json"
            }
        };

        const response = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const raw = await response.json().catch(() => ({}));
        const validation = validateGeminiResponse(response, raw);

        if (validation.valid) {
            logger.info("gemini.multimodal.v1Fallback.success", {
                model: V1_FALLBACK_MODEL
            });
            return validation.text;
        }
    } catch (e) {
        errors.push(`V1 Fallback: ${e?.message}`);
    }

    const err = new Error("All multimodal models failed: " + errors.join(" | "));
    err.details = errors;
    throw err;
}

// ============================================================================
// FILE API (Large Datasets)
// ============================================================================

/**
 * Upload file to Gemini API for processing
 * @param {Object} params - { apiKey, buffer, mimeType, displayName }
 * @returns {Promise<string>} File URI
 */
async function uploadFileToGemini(params) {
    const { apiKey, buffer, mimeType, displayName } = params;

    // 1. Initial Resumable Upload Request (Simple version for Cloud Functions)
    // For simplicity in Node environment with small-medium files (<200MB), we can use strict upload or simpler flow.
    // However, the standard `upload/v1beta/files` endpoint supports simple upload for smaller files (<200MB) via POST.
    // We will use the standard "media" upload if possible or the recommended multipart.

    // Actually, per docs, for "small" files we can use the `uploadType=media` or just standard POST with correct headers details.
    // But the most robust way without complex resumable logic is: POST /upload/v1beta/files + X-Goog-Upload-Protocol: raw

    const uploadUrl = `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`;

    try {
        const response = await fetchFn(uploadUrl, {
            method: "POST",
            headers: {
                "X-Goog-Upload-Protocol": "raw",
                "X-Goog-Upload-Command": "start, upload, finalize", // One-shot
                "X-Goog-Upload-Header-Content-Length": String(buffer.length),
                "X-Goog-Upload-Header-Content-Type": mimeType,
                "Content-Type": mimeType,
                "Content-Length": String(buffer.length)
            },
            body: buffer
        });

        const raw = await response.json().catch(() => ({}));

        if (!response.ok) {
            const msg = raw?.error?.message || raw?.message || "File upload failed";
            throw new Error(`Gemini File Upload Failed: ${msg}`);
        }

        const fileUri = raw?.file?.uri;
        const fileName = raw?.file?.name;

        if (!fileUri || !fileName) {
            throw new Error("Gemini File Upload: No file URI or Name returned");
        }

        logger.info("gemini.upload.success", { fileUri, fileName, size: buffer.length });

        // CRITICAL FIX: Poll until file is ACTIVE to avoid race conditions
        await waitForFileActive(apiKey, fileName);

        return fileUri;

    } catch (e) {
        logger.error("gemini.upload.error", { error: e.message });
        throw e;
    }
}

/**
 * Poll file status until it is ACTIVE
 */
async function waitForFileActive(apiKey, fileName) {
    const url = `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${encodeURIComponent(apiKey)}`;

    logger.info("gemini.file.polling", { fileName });

    for (let i = 0; i < 30; i++) { // Max 30 seconds wait
        try {
            const res = await fetchFn(url);
            const data = await res.json();

            if (!res.ok) {
                throw new Error(`Failed to check file status: ${data?.error?.message || res.statusText}`);
            }

            const state = data.state;
            logger.info("gemini.file.status", { fileName, state, attempt: i + 1 });

            if (state === "ACTIVE") {
                return true;
            }

            if (state === "FAILED") {
                throw new Error(`File processing failed: ${data.error?.message || "Unknown error"}`);
            }

            // Wait 1s
            await new Promise(r => setTimeout(r, 1000));
        } catch (e) {
            logger.warn("gemini.file.poll_error", { error: e.message });
            // If it's a transient network error, we retry. If it's a hard error, we might want to stop.
            // For now, continue loop unless specific break conditions.
            if (i === 29) throw e;
            await new Promise(r => setTimeout(r, 1000));
        }
    }
    throw new Error("File processing timed out (still PROCESSING after 30s)");
}

// ============================================================================
// CONTEXT CACHING
// ============================================================================

/**
 * Create a context cache for large files/contexts
 * @param {Object} params - { apiKey, fileUri, mimeType, systemInstruction, ttlSeconds, model }
 * @returns {Promise<string>} Cached Content Resource Name (e.g. "cachedContents/123...")
 */
async function createContextCache(params) {
    const { apiKey, fileUri, mimeType, systemInstruction, ttlSeconds = 600, model } = params;

    // Caching requires a stable model version that supports it (e.g., gemini-1.5-flash-001)
    // We default to the provided model or a stable flash version
    const usageModel = model || "models/gemini-1.5-flash-001";

    const url = `https://generativelanguage.googleapis.com/v1beta/cachedContents?key=${encodeURIComponent(apiKey)}`;

    const body = {
        model: usageModel,
        contents: [
            {
                role: "user",
                parts: [
                    { fileData: { fileUri, mimeType } }
                ]
            }
        ],
        ttl: `${ttlSeconds}s`
    };

    if (systemInstruction) {
        body.systemInstruction = {
            parts: [{ text: systemInstruction }]
        };
    }

    try {
        const response = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const raw = await response.json().catch(() => ({}));

        if (!response.ok) {
            const msg = raw?.error?.message || raw?.message || "Cache creation failed";
            throw new Error(`Gemini Cache Creation Failed: ${msg}`);
        }

        const cacheName = raw?.name;
        if (!cacheName) {
            throw new Error("Gemini Cache: No name returned");
        }

        logger.info("gemini.cache.created", { cacheName, ttlSeconds, model: usageModel });
        return cacheName;

    } catch (e) {
        logger.error("gemini.cache.error", { error: e.message });
        throw e;
    }
}

// ============================================================================
// JSON REPAIR (Uses fast model)
// ============================================================================

/**
 * Repair broken JSON using Gemini (uses fast model for speed)
 */
async function repairJsonWithGemini(params) {
    const { apiKey, brokenText } = params;

    const repairPrompt = `You are a strict JSON repair engine.
Input: A malformed JSON string.
Output: The fixed, valid JSON string.
Rules:
1. Remove any markdown formatting (backticks, etc).
2. Fix trailing commas.
3. specific error context: The JSON parser failed.
4. Return ONLY the raw JSON. Do not explain.

Malformed JSON:
${brokenText}`;

    const model = FAST_MODELS[0];
    const url = getGeminiEndpoint(model, apiKey, false);

    const body = {
        contents: [{ role: "user", parts: [{ text: repairPrompt }] }],
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 8192,
            responseMimeType: "application/json" // FORCE JSON MODE
        }
    };

    try {
        const response = await fetchFn(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const raw = await response.json().catch(() => ({}));

        if (!response.ok) {
            logger.error("JSON repair failed", { status: response.status, model });
            return brokenText;
        }

        const text = raw?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join("\n") || "";
        return text || brokenText;
    } catch (e) {
        logger.error("JSON repair error", { error: e?.message });
        return brokenText;
    }
}

// ============================================================================
// IMAGE GENERATION/EDITING
// ============================================================================

/**
 * Call Gemini API for image editing/generation
 * Uses IMAGE_GEN_MODELS tier for best quality
 */
/**
 * Call Gemini API for image EDITING (not just generation)
 * Uses Gemini 2.0 Flash which supports both image input AND output
 * 
 * CRITICAL: This is for EDITING existing images, not generating from scratch
 * The model receives the original image and modifies it based on the prompt
 */
async function callGeminiImageEdit(params) {
    const { apiKey, imageBase64, mimeType, prompt, aspectRatio, editMode = 'preserve' } = params;

    // IMAGE_EDIT_MODELS imported from helpers at top

    const errors = [];

    // PHASE 1: Try IMAGE EDIT models first (Gemini 2.0 Flash with image output)
    // These can actually EDIT the image while preserving elements
    for (const modelConfig of IMAGE_EDIT_MODELS) {
        const modelName = modelConfig.name;

        logger.info("gemini.imageEdit.attempt", {
            model: modelName,
            priority: modelConfig.priority,
            phase: "edit",
            editMode
        });

        try {
            const url = getGeminiEndpoint(modelName, apiKey, false);

            // CRITICAL: Image comes FIRST, then the edit instruction
            // This tells the model to MODIFY the existing image
            const body = {
                contents: [{
                    role: "user",
                    parts: [
                        // Original image FIRST - this is what we want to edit
                        {
                            inlineData: {
                                mimeType: String(mimeType),
                                data: String(imageBase64)
                            }
                        },
                        // Edit instruction SECOND
                        {
                            text: buildImageEditPrompt(prompt, editMode, aspectRatio)
                        }
                    ]
                }],
                generationConfig: {
                    // Dynamic temperature based on mode:
                    // 'preserve' = 0.4 (conservative), 'upgrade' = 0.85 (creative), 'professional'/'transform' = 1.0 (very creative)
                    temperature: editMode === 'preserve' ? 0.4 : (editMode === 'upgrade' ? 0.85 : 1.0),
                    // Request BOTH text and image output
                    responseModalities: ["TEXT", "IMAGE"],
                    responseMimeType: "text/plain"
                },
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
                ]
            };

            const response = await fetchFn(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            const txt = await response.text();

            logger.info("gemini.imageEdit.response", {
                model: modelName,
                status: response.status,
                textLength: txt.length
            });

            if (!response.ok) {
                const errorMsg = `Model ${modelName} -> HTTP ${response.status} - ${txt.slice(0, 300)}`;
                errors.push(errorMsg);
                logger.warn("gemini.imageEdit.fallback", { model: modelName, error: errorMsg });
                continue;
            }

            let json;
            try {
                json = JSON.parse(txt);
            } catch {
                errors.push(`Model ${modelName} -> Invalid JSON response`);
                continue;
            }

            // Extract image from response
            const parts = json?.candidates?.[0]?.content?.parts || [];
            const imgPart = parts.find(p =>
                p?.inlineData?.data ||
                p?.inline_data?.data ||
                p?.fileData?.fileUri
            );

            const imgBase64 = imgPart?.inlineData?.data || imgPart?.inline_data?.data;

            if (imgBase64) {
                logger.info("gemini.imageEdit.success", {
                    model: modelName,
                    phase: "edit",
                    responseSize: imgBase64.length
                });
                return imgBase64;
            } else {
                // Check if model returned text explaining why it couldn't edit
                const textPart = parts.find(p => p?.text);
                if (textPart?.text) {
                    logger.warn("gemini.imageEdit.textOnlyResponse", {
                        model: modelName,
                        response: textPart.text.slice(0, 200)
                    });
                }
                errors.push(`Model ${modelName} -> No image in response`);
            }

        } catch (e) {
            errors.push(`Model ${modelName} -> Error: ${e.message}`);
            logger.warn("gemini.imageEdit.error", { model: modelName, error: e.message });
        }
    }

    // PHASE 2: Fallback to Imagen (generation only - less ideal but better than nothing)
    logger.warn("gemini.imageEdit.fallbackToGeneration", {
        reason: "All edit models failed, falling back to pure generation",
        errors: errors.slice(0, 3)
    });

    for (const modelConfig of IMAGE_GEN_MODELS) {
        const modelName = modelConfig.name;
        const isImagen = modelName.includes('imagen');

        if (!isImagen) continue; // Only use Imagen for fallback generation

        logger.info("gemini.imageGeneration.attempt", {
            model: modelName,
            priority: modelConfig.priority,
            phase: "generation-fallback"
        });

        try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:predict?key=${encodeURIComponent(apiKey)}`;

            const body = {
                instances: [{ prompt: buildImageGenerationPrompt(prompt) }],
                parameters: {
                    sampleCount: 1,
                    aspectRatio: aspectRatio || "1:1",
                    // Imagen 3+ supports these for better quality
                    ...(modelName.includes('imagen-4') || modelName.includes('imagen-3') ? {
                        personGeneration: "dont_allow",
                        safetySetting: "block_some"
                    } : {})
                }
            };

            const response = await fetchFn(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            });

            const txt = await response.text();

            if (!response.ok) {
                errors.push(`Imagen ${modelName} -> HTTP ${response.status}`);
                continue;
            }

            const json = JSON.parse(txt);
            const imgBase64 = json?.predictions?.[0]?.bytesBase64Encoded;

            if (imgBase64) {
                logger.info("gemini.imageGeneration.success", { model: modelName });
                return imgBase64;
            }

        } catch (e) {
            errors.push(`Imagen ${modelName} -> ${e.message}`);
        }
    }

    // All models failed
    const err = new Error("All image models failed: " + errors.join(" | "));
    err.details = errors;
    throw err;
}

const LAYOUT_BY_RATIO = {
    '1:1': {
        headline: 'Top 20%',
        product: 'Center, 50% of space, hero placement',
        cta: 'Bottom center or bottom-right',
        structure: 'Balanced, symmetrical composition'
    },
    '9:16': {
        headline: 'Top 15%, large and bold',
        product: 'Middle 50%, vertical alignment',
        cta: 'Bottom 20%, full width or large button',
        structure: 'Vertical stack: Text -> Product -> CTA'
    },
    '1.91:1': {
        headline: 'Left side, top aligned',
        product: 'Right side, 40% width',
        cta: 'Left side, below text',
        structure: 'Horizontal split: Text/CTA (Left) - Product (Right)'
    },
    '4:5': {
        headline: 'Top 20%',
        product: 'Center-bottom',
        cta: 'Bottom center',
        structure: 'Vertical stack, similar to 9:16 but more compact'
    },
    '16:9': {
        headline: 'Left 40%',
        product: 'Right 40%',
        cta: 'Left, below headline',
        structure: 'Cinematic wide: distinct zones for text and product'
    }
};

/**
 * Build the edit prompt with mode-specific rules
 * @param {string} userPrompt - The user's instruction
 * @param {string} mode - 'preserve' | 'upgrade' | 'transform'
 * @param {string} aspectRatio - Target ratio (only for transform mode)
 */
function buildImageEditPrompt(userPrompt, mode = 'preserve', aspectRatio = '') {
    const basePrompt = `You are an Expert Performance Marketing Designer specializing in high-CTR ad banners.`;

    const NEGATIVE_EXAMPLES = `
NEGATIVE EXAMPLES / WHAT NOT TO DO:
❌ DO NOT add any instruction text like "Task:", "Context:", or "Instructions:" to the image.
❌ DO NOT translate any text to English if the original is in another language.
❌ DO NOT modify the product packaging or logo appearance.
❌ DO NOT add realistic people or faces unless explicitly asked.
`;

    // MODE 1: PRESERVE (Default - strict safety)
    if (mode === 'preserve') {
        return `${basePrompt}

TASK: Edit this image while STRICTLY PRESERVING brand identity and product appearance.

CRITICAL PRESERVATION RULES:
1. Keep ALL existing product packaging EXACTLY as shown - do not modify labels, shapes, or colors of products
2. Keep the brand logo in its EXACT current form and position
3. Keep the same aspect ratio and overall composition
4. Keep existing brand colors as the dominant palette

ALLOWED MODIFICATIONS:
- Improve text clarity and contrast
- Adjust layout spacing for better hierarchy
- Enhance lighting and shadows
- Add or improve CTA button
- Simplify cluttered backgrounds

${NEGATIVE_EXAMPLES}

EDIT INSTRUCTIONS:
${userPrompt}

Generate the edited version.`;
    }

    // MODE 2: UPGRADE (Creative changes encouraged, keep brand identity)
    if (mode === 'upgrade') {
        // STRIP MARKDOWN HEADERS to avoid confusing the model
        const cleanPrompt = userPrompt
            .replace(/##/g, '')
            .replace(/\*\*/g, '')
            .replace(/- /g, '')
            .trim();

        return `${basePrompt}

⚠️ CRITICAL: YOU MUST MAKE VISIBLE, NOTICEABLE CHANGES TO THIS IMAGE.
The output MUST look SIGNIFICANTLY DIFFERENT from the input. Minor tweaks are NOT acceptable.

TASK: UPGRADE this banner to maximize click-through rate.

REQUIRED CHANGES (Do ALL of these):
1. ✅ MOVE elements to different positions
2. ✅ INCREASE text size and contrast significantly
3. ✅ ADD a prominent, eye-catching CTA button if missing
4. ✅ SIMPLIFY the background - remove clutter
5. ✅ ENHANCE colors - make them more vibrant and attention-grabbing
6. ✅ REORGANIZE the visual hierarchy (Headline → Product → CTA)

PRESERVE (Brand Identity Only):
🔒 The product appearance (packaging, logo on product)
🔒 The original text language (do not translate)

${NEGATIVE_EXAMPLES}

SPECIFIC IMPROVEMENTS:
${cleanPrompt}

OUTPUT: A VISIBLY DIFFERENT, HIGH-CONVERTING BANNER. The viewer must immediately see this is an improved version.`;
    }

    // MODE 3: PROFESSIONAL / TRANSFORM (High creativity, total redesign)
    if (mode === 'professional' || mode === 'transform') {
        return `${basePrompt}

TASK: RECREATE and REDESIGN this advertisement from scratch for a premium professional look.

GOAL: A clean, modern, high-end agency design. 
DO NOT simply tweak the original. CREATE A NEW LAYOUT.

STRICT BRAND SAFETY:
1. 🔒 Logo MUST be visible and exact
2. 🔒 Brand colors MUST be dominant
3. 🔒 Product packaging MUST look real and undistorted
4. 🔒 Text MUST be legible and in the correct language

DESIGN DIRECTIVES (MODERN STYLE):
- Use generous whitespace (breathing room)
- Create a clear visual hierarchy (Headline > Product > CTA)
- Use a clean, clutter-free background (subtle gradient or solid)
- Align elements professionally (grid-based layout)

${NEGATIVE_EXAMPLES}

DESIGN BRIEF:
${userPrompt}

Generate the Professional Redesign.`;
    }

    // MODE 4: TRANSFORM (Resize/Restructure for specific aspect ratio)
    if (mode === 'transform') {
        const layoutRules = LAYOUT_BY_RATIO[aspectRatio] || {
            headline: 'Prominent, high contrast',
            product: 'Clearly visible',
            cta: 'Actionable placement',
            structure: 'Optimized for aspect ratio'
        };

        const structuralGuide = aspectRatio ? `\nTARGET ASPECT RATIO: ${aspectRatio}
You MUST completely restructure the layout for ${aspectRatio} format.

LAYOUT RULES FOR THIS RATIO:
- Headline: ${layoutRules.headline}
- Product: ${layoutRules.product}
- CTA: ${layoutRules.cta}
- Structure: ${layoutRules.structure}` : '';

        return `${basePrompt}
${structuralGuide}

TASK: Adapt this advertisement to a new aspect ratio.

RULES:
1. 🔄 COMPLETELY RESTRUCTURE the layout for the new aspect ratio
2. 🔄 Move/Resize elements as needed to fit the new space
3. 🔒 KEEP strict brand identity (product look, logo, colors)
4. 🔒 Do NOT cut off text or products
5. 🔒 FILL the entire canvas (no blank borders)

${NEGATIVE_EXAMPLES}

EDIT INSTRUCTIONS:
${userPrompt}

Generate the resized/adapted version.`;
    }

    // Default fallback
    return `${basePrompt}\n${userPrompt}`;
}

/**
 * Build generation prompt for Imagen fallback (when editing isn't possible)
 */
function buildImageGenerationPrompt(userPrompt) {
    return `Create a professional product advertisement image.

STYLE REQUIREMENTS:
- Clean, modern aesthetic
- Professional product photography style
- High contrast for readability
- No people or faces
- Commercial advertising quality

CONTENT:
${userPrompt}

Generate a high-quality advertisement image.`;
}

// ============================================================================
// MARKET RESEARCH (with Search)
// ============================================================================

/**
 * Conduct market research using Google Search
 * @param {Object} params - { apiKey, industry, region, company }
 * @returns {Promise<string>} Market research text
 */
// function moved to benchmarks.js

// ============================================================================
// EXPORTS
// ============================================================================

// ============================================================================
// SEARCH-ENABLED ANALYSIS (PHASE 2 UPGRADE)
// ============================================================================

/**
 * Call Gemini with Search capability and robust 3-tier fallback
 * Strategy: PRIMARY (Reasoning/Search) -> BACKUP (Stable) -> EMERGENCY (Fast)
 * 
 * @param {string} prompt - Input prompt
 * @param {Object} options - { apiKey, enableSearch, temperature, maxOutputTokens, systemInstruction, responseSchema }
 * @returns {Promise<{text: string, model: string, tier: string}>} Result object
 */
async function callGeminiWithSearch(prompt, options) {
    const {
        apiKey,
        enableSearch = false,
        temperature = 0.1,
        maxOutputTokens = 8192,
        systemInstruction,
        responseSchema
    } = options;

    const { MODEL_HIERARCHY } = require("./helpers");

    // Define the fallback chain
    // 1. PRIMARY: Best quality, supports Search (v1beta)
    // 2. BACKUP: Proven stable model (v1beta)
    // 3. EMERGENCY: Lowest latency, reliable (v1beta)
    const TIER_CHAIN = [
        { id: MODEL_HIERARCHY.PRIMARY, tier: 'PRIMARY', timeout: 30000 },
        { id: MODEL_HIERARCHY.BACKUP, tier: 'BACKUP', timeout: 25000 },
        { id: MODEL_HIERARCHY.EMERGENCY, tier: 'EMERGENCY', timeout: 15000 }
    ];

    const errors = [];

    for (const tierConfig of TIER_CHAIN) {
        const model = tierConfig.id;
        const tierName = tierConfig.tier;

        try {
            logger.info("gemini.tier_attempt", {
                tier: tierName,
                model,
                enableSearch
            });

            // v1beta is REQUIRED for search tools
            const url = getGeminiEndpoint(model, apiKey, false);

            const tools = enableSearch ? [{ googleSearch: {} }] : [];

            const body = {
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                tools: tools,
                generationConfig: {
                    temperature,
                    maxOutputTokens,
                    // Note: If enableSearch is TRUE, we CANNOT use JSON mode (API limitation).
                    // If enableSearch is FALSE, we SHOULD use JSON mode if schema provided.
                    responseMimeType: (enableSearch) ? "text/plain" : "application/json",
                    ...(responseSchema ? { responseSchema } : {})
                },
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
                ]
            };

            if (systemInstruction) {
                body.system_instruction = { parts: [{ text: systemInstruction }] };
            }

            // Custom timeout per tier
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), tierConfig.timeout);

            const response = await fetchFn(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (response.status === 429 || response.status === 503) {
                throw new Error(`HTTP ${response.status} (Retry recommended)`);
            }

            const raw = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(`Gemini Call Failed: HTTP ${response.status} - ${JSON.stringify(raw.error)}`);
            }

            const candidate = raw?.candidates?.[0];
            const text = candidate?.content?.parts?.map(p => p.text).filter(Boolean).join('\n') || '';

            if (candidate?.finishReason && !['STOP', 'MAX_TOKENS'].includes(candidate.finishReason)) {
                logger.warn("gemini.abnormal_finish", { reason: candidate.finishReason, tier: tierName });
            }

            // Success!
            logger.info("gemini.tier_success", {
                tier: tierName,
                model,
                responseLength: text.length
            });

            // If we used search, check for grounding metadata
            if (enableSearch && candidate?.groundingMetadata) {
                logger.info('gemini.search_grounding', {
                    queries: candidate.groundingMetadata.searchEntryPoint?.renderedContent,
                    sources: candidate.groundingMetadata.groundingChunks?.length
                });
            }

            // Return rich object so caller knows which model worked
            // NOTE: Existing callers might expect JUST text.
            // We'll modify callers to handle object, OR return text property with hidden properties.
            // For now, let's return the simplified TEXT to minimize breaking changes, 
            // but attach metadata to it if possible? No, string is primitive.
            // Requirement says: "Return model tier in response metadata".
            // So we MUST return an object.
            // We will update conductMarketResearch and synthesis to handle this object.
            return {
                text,
                model,
                tier: tierName,
                raw // useful for debug
            };

        } catch (e) {
            const isTimeout = e.name === 'AbortError';
            const errorMsg = isTimeout ? `Timeout after ${tierConfig.timeout}ms` : e.message;

            errors.push(`${tierName} (${model}) -> ${errorMsg}`);

            logger.warn("gemini.tier_failed", {
                tier: tierName,
                model,
                error: errorMsg,
                nextTier: TIER_CHAIN[TIER_CHAIN.indexOf(tierConfig) + 1]?.tier || 'NONE'
            });

            // Continue to next tier...
        }
    }

    // If we get here, all tiers failed
    logger.error("gemini.all_tiers_failed", { errors });
    throw new Error(`All Gemini tiers failed: ${errors.join(" | ")}`);
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    // Core functions
    callGeminiTextAnalysisWithFallback,
    callGeminiMultimodalAnalysis,
    repairJsonWithGemini,
    callGeminiImageEdit,
    callGeminiWithSearch,
    // Utilities (for testing)
    validateGeminiResponse,
    callGeminiSingle,
    uploadFileToGemini,
    createContextCache
};
