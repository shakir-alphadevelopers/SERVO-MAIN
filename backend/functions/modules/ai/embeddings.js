// backend/functions/modules/ai/embeddings.js
// Gemini Embeddings - Vector Generation for Similarity Search
// Uses text-embedding-004 for high-performance retrieval

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { verifyAuth, verifyWorkspaceAccess, handleAuthError } = require("../shared/authMiddleware");
const { geminiApiKey } = require("./helpers");

// Fetch fallback
const fetchFn =
    globalThis.fetch ||
    (async (...args) => {
        const mod = await import("node-fetch");
        return mod.default(...args);
    });

/**
 * Call Gemini Embedding API
 */
async function callGeminiEmbedding(apiKey, text, model = "models/text-embedding-004") {
    const url = `https://generativelanguage.googleapis.com/v1beta/${model}:embedContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
        content: {
            parts: [{ text: text }]
        }
    };

    const response = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Embedding API Error ${response.status}: ${errText}`);
    }

    const result = await response.json();
    return result.embedding.values;
}

const geminiGenerateEmbedding = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 60, memory: "512MiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const requestId = req.headers["x-request-id"] || crypto.randomUUID();

        try {
            // ✅ SECURE: Verify token
            const { uid } = await verifyAuth(req);
            const { workspaceId, text } = req.body;

            if (!workspaceId) return res.status(400).json({ error: "Missing workspaceId" });
            if (!text) return res.status(400).json({ error: "Missing text content" });

            // ✅ SECURE: Verify access
            await verifyWorkspaceAccess(uid, workspaceId);

            const apiKey = geminiApiKey.value();

            logger.info("embeddings.generate.start", { requestId, textLength: text.length });

            const vector = await callGeminiEmbedding(apiKey, text);

            logger.info("embeddings.generate.success", { requestId });

            return res.status(200).json({
                vector,
                model: "text-embedding-004",
                dim: vector.length
            });

        } catch (e) {
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }
            logger.error("embeddings.error", { requestId, error: e.message });
            return res.status(500).json({ error: "Embedding generation failed", details: e.message });
        }
    }
);

module.exports = {
    geminiGenerateEmbedding
};
