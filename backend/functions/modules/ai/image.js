// backend/functions/modules/ai/image.js
// Gemini Image Analysis (Creative Audit)
// FULL IMPLEMENTATION - extracted from main index.js

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { verifyAuth, verifyWorkspaceAccess, handleAuthError } = require("../shared/authMiddleware");
const { geminiApiKey, safeParseJson } = require("./helpers");
const { validateImageSize } = require("./validation");
const { buildAnalysisContext } = require("./context");
const { repairJsonWithGemini } = require("./gemini");
const analysis = require("../../analysis");
const { learnFromHighScoreAnalysis } = require("./memoryService");

// Fetch fallback
const fetchFn =
  globalThis.fetch ||
  (async (...args) => {
    const mod = await import("node-fetch");
    return mod.default(...args);
  });

const geminiAnalyzeMedia = onRequest(
  { secrets: [geminiApiKey], timeoutSeconds: 300, memory: "2GiB" }, // Increased for video processing
  async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const requestId = req.headers["x-request-id"] || crypto.randomUUID();

    try {
      // ✅ SECURE: Verify token and extract UID from verified token
      const { uid } = await verifyAuth(req);

      let {
        workspaceId,
        imageBase64, // Legacy support
        fileUri,     // NEW: File API support
        mimeType,
        context,
        language,
        targetLanguage = "lv",
        market = "Latvia",
        audience = "General consumer",
        goal = "Conversion",
        calibration,
      } = req.body || {};

      if (!workspaceId) {
        return res.status(400).json({ error: "Missing workspaceId" });
      }

      // ✅ SECURE: Verify user is a member of this workspace
      await verifyWorkspaceAccess(uid, workspaceId);

      try {
        await consumeCredit(uid, workspaceId);
      } catch (e) {
        return handleConsumptionError(e, res);
      }

      const apiKey = geminiApiKey.value();

      // Resilience: Ensure calibration object exists
      if (!calibration) {
        calibration = {
          targetLanguage,
          market,
          goal,
          approved: true
        };
      } else {
        calibration.targetLanguage = calibration.targetLanguage || targetLanguage;
        calibration.market = calibration.market || market;
        calibration.goal = calibration.goal || goal;
        calibration.approved = true;
      }

      // Sync variables
      targetLanguage = calibration.targetLanguage;
      market = calibration.market;
      goal = calibration.goal;

      // Strict validation: reject CSV payloads
      if (req.body?.csvText || req.body?.analysisType) {
        return res.status(400).json({
          error: "Invalid payload for media analysis. Use /geminiAnalyzeCsv for CSV analysis.",
        });
      }

      // Validation: Must have either imageBase64 OR fileUri
      if (!imageBase64 && !fileUri) {
        return res.status(400).json({ error: "Missing media data (imageBase64 or fileUri)" });
      }
      if (!mimeType) return res.status(400).json({ error: "Missing mimeType" });

      // If imageBase64 (legacy), validate size
      if (imageBase64) {
        validateImageSize(imageBase64);
      }

      const isVideo = mimeType.startsWith("video/");
      const isAudio = mimeType.startsWith("audio/");

      let source = "creative";
      if (isVideo) source = "video";
      if (isAudio) source = "audio";

      const ctx = context || { product: "", audience: "", offer: "" };
      const draftLang = language === "LV" ? "LV" : "EN";

      const analysisContext = buildAnalysisContext({
        requestId,
        source: source, // 'creative', 'video', or 'audio'
        step: "audit",
        targetLanguage,
        market,
        audience,
        goal,
        calibration,
        context: {
          product: ctx.product || "",
          audience: ctx.audience || "",
          offer: ctx.offer || "",
          draftLanguage: draftLang,
        },
      });

      // Use specialized prompts for Audio/Video if available
      const promptType = isAudio ? "audio" : "creative";

      const { text: prompt, metadata } = analysis.getSystemPrompt({
        type: promptType,
        extraContext: JSON.stringify(analysisContext, null, 2),
        requestId,
      });

      logger.info("media.audit.start", { requestId, isVideo, mimeType, ...metadata });

      const { callGeminiMultimodalAnalysis } = require("./gemini");

      let text;
      try {
        text = await callGeminiMultimodalAnalysis({
          apiKey,
          prompt,
          imageBase64, // Can be null if fileUri is present
          fileData: fileUri ? { fileUri, mimeType } : null,
          mimeType,
          temperature: 0.2, // Slightly higher for video interpretation?
          maxTokens: 8192
        });
      } catch (geminiErr) {
        logger.error(`geminiAnalyzeMedia error`, { requestId, error: geminiErr.message });
        return res.status(502).json({ error: "Gemini upstream error", details: geminiErr.details || geminiErr.message });
      }

      if (!text) return res.status(502).json({ error: "Empty Gemini response" });

      let parsed = safeParseJson(text);
      if (!parsed.ok) {
        const repaired = await repairJsonWithGemini({ apiKey, brokenText: parsed.candidate });
        parsed = safeParseJson(repaired);
      }

      if (!parsed.ok) {
        return res.status(502).json({
          error: "Gemini returned non-JSON response (even after repair)",
          parseError: parsed.error,
          rawText: parsed.rawText,
        });
      }

      const result = analysis.normalizeCreativeAuditResult(parsed.data);

      // AUTOMATIC LEARNING: If score is high (>70), learn from it
      if (result.score > 70) {
        // Fire and forget - don't await/block response
        learnFromHighScoreAnalysis({
          apiKey,
          userId: uid,
          workspaceId,
          analysisResult: result,
          imageContext: {
            detectedLanguage: result.detectedLanguage,
            context: ctx
          }
        }).catch(err => {
          logger.warn("auto_learning.failed", { error: err.message });
        });
      }

      return res.status(200).json(result);
    } catch (e) {
      // Handle authentication/authorization errors separately
      if (e.statusCode === 401 || e.statusCode === 403) {
        return handleAuthError(e, res);
      }

      logger.error("geminiAnalyzeMedia error", { requestId, error: e.message || String(e), stack: e.stack });
      return res.status(e.statusCode || 500).json({
        error: "Media analysis failed",
        message: e?.message || String(e),
        modelTried: e?.model,
        details: e?.details,
      });
    }
  }
);

module.exports = {
  geminiAnalyzeImage: geminiAnalyzeMedia, // Alias for backward compatibility
  geminiAnalyzeMedia
};
