// backend/functions/modules/ai/legacy.js
// Gemini Legacy Analysis - BACKWARD COMPATIBILITY

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { geminiApiKey, safeParseJson, GEMINI_TEXT_MODEL_PRIMARY } = require("./helpers");
const { validateImageSize } = require("./validation");
const { buildAnalysisContext } = require("./context");
const { repairJsonWithGemini } = require("./gemini");
const analysis = require("../../analysis");

const fetchFn =
  globalThis.fetch ||
  (async (...args) => {
    const mod = await import("node-fetch");
    return mod.default(...args);
  });

exports.geminiAnalyze = onRequest(
  { secrets: [geminiApiKey], timeoutSeconds: 90, memory: "1GiB" },
  async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const requestId = req.headers["x-request-id"] || crypto.randomUUID();

    try {
      const { uid, workspaceId, imageBase64, mimeType, context, language, targetLanguage = "en", market = "Global", audience = "General consumer" } =
        req.body || {};

      if (!uid || !workspaceId) {
        return res.status(400).json({ error: "Missing uid or workspaceId" });
      }

      // ROUTING: Delegate Strategy Simulation to new module
      // The frontend sends { task: "runAiSimulation", ... } to this endpoint
      if (req.body.task === "runAiSimulation") {
        const simulation = require("./simulation");
        return simulation.geminiSimulate(req, res);
      }

      try {
        await consumeCredit(uid, workspaceId);
      } catch (e) {
        return handleConsumptionError(e, res);
      }

      const apiKey = geminiApiKey.value();
      if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

      if (!imageBase64 || !mimeType) return res.status(400).json({ error: "Missing imageBase64 or mimeType" });

      validateImageSize(imageBase64);

      const ctx = context || { product: "", audience: "", offer: "" };
      const draftLang = language === "LV" ? "LV" : "EN";

      const analysisContext = buildAnalysisContext({
        requestId,
        source: "creative",
        step: "legacy",
        targetLanguage,
        market,
        audience,
        context: {
          product: ctx.product || "",
          audience: ctx.audience || "",
          offer: ctx.offer || "",
          draftLanguage: draftLang,
        },
      });

      const { text: prompt, metadata } = analysis.getSystemPrompt({
        type: "creative",
        extraContext: JSON.stringify(analysisContext, null, 2),
        requestId,
      });

      logger.info("prompt.meta", { requestId, ...metadata });

      const model = GEMINI_TEXT_MODEL_PRIMARY;
      const url = `https://generativelanguage.googleapis.com/v1alpha/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const body = {
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              { inlineData: { mimeType: String(mimeType), data: String(imageBase64) } },
            ],
          },
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 8192, responseMimeType: "application/json" },
      };

      const r = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const raw = await r.json().catch(() => ({}));
      if (!r.ok) {
        logger.error("geminiAnalyze upstream error", { requestId, response: raw });
        return res.status(r.status || 500).json({ error: "Gemini upstream error", details: raw });
      }

      const text =
        raw?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join("\n") || "";

      if (!text) return res.status(502).json({ error: "Empty Gemini response", raw });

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

      return res.status(200).json(analysis.normalizeCreativeAuditResult(parsed.data));
    } catch (e) {
      logger.error("geminiAnalyze error", { requestId, error: e.message || String(e), stack: e.stack });
      return res.status(500).json({
        error: "Gemini analyze failed",
        message: e?.message || String(e),
        modelTried: e?.model,
        details: e?.details,
      });
    }
  }
);

// geminiAnalyze is already exported via exports.geminiAnalyze above
