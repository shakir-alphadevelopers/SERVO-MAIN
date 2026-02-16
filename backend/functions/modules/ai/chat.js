// backend/functions/modules/ai/chat.js
// AI Copilot Chat Endpoint

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { geminiApiKey } = require("./helpers");
const { buildCopilotSystemPrompt } = require("./context");
const { setCors } = require("../shared/cors");

const fetchFn =
  globalThis.fetch ||
  (async (...args) => {
    const mod = await import("node-fetch");
    return mod.default(...args);
  });

exports.chat = onRequest(
  {
    secrets: [geminiApiKey],
    timeoutSeconds: 60,
    memory: "512MiB",
  },
  async (req, res) => {
    const requestId = crypto.randomBytes(8).toString("hex");

    try {
      // ✅ SECURE: Use allowlist-based CORS instead of wildcard
      setCors(req, res);

      if (req.method === "OPTIONS") {
        return res.status(204).send("");
      }

      const { messages, analysisContext } = req.body;

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: "messages array required" });
      }

      const apiKey = geminiApiKey.value();
      if (!apiKey) {
        return res.status(500).json({ error: "Missing GEMINI_API_KEY" });
      }

      // Build system prompt with analysis context
      const systemPrompt = buildCopilotSystemPrompt(analysisContext);

      logger.info("Chat request", {
        requestId,
        messageCount: messages.length,
        hasContext: !!analysisContext,
        contextKeys: analysisContext ? Object.keys(analysisContext) : []
      });

      // Prepare messages for Gemini
      const geminiMessages = [
        { role: "user", parts: [{ text: systemPrompt }] },
        ...messages.map(msg => ({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }]
        }))
      ];

      const { FAST_MODELS } = require("./helpers");
      let aiMessage = "";

      const errors = [];

      // Try models in order (Fastest -> Fallback)
      for (const model of FAST_MODELS) {
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

          const geminiResponse = await fetchFn(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: geminiMessages,
              tools: [{ googleSearch: {} }], // Enable Smart Search
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048,
              }
            })
          });

          if (!geminiResponse.ok) {
            errors.push(`Model ${model} -> HTTP ${geminiResponse.status}`);
            continue;
          }

          const data = await geminiResponse.json();
          const candidate = data.candidates?.[0]?.content?.parts?.[0]?.text;

          if (candidate) {
            aiMessage = candidate;
            logger.info("Chat success", { model, requestId });
            break;
          } else {
            errors.push(`Model ${model} -> Empty response`);
          }
        } catch (e) {
          errors.push(`Model ${model} -> ${e.message}`);
        }
      }

      if (!aiMessage) {
        const details = errors.join(" | ");
        logger.error("All chat models failed", { requestId, details });
        return res.status(500).json({ error: "AI request failed", details });
      }

      logger.info("Chat response generated", { requestId, messageLength: aiMessage.length });

      return res.status(200).json({
        id: requestId,
        role: "assistant",
        content: aiMessage
      });

    } catch (error) {
      logger.error("Chat endpoint error", { requestId, error: error.message, stack: error.stack });
      return res.status(500).json({ error: "Chat failed", message: error.message });
    }
  }
);

// chat is already exported via exports.chat above
