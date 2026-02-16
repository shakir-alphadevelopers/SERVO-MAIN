// backend/functions/promptLoader.js
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");

const PROMPTS_DIR = path.join(__dirname, "prompts");
const cache = new Map();

function sha1(str) {
    return crypto.createHash("sha1").update(str, "utf8").digest("hex");
}

function readFileMeta(absPath) {
    try {
        const content = fs.readFileSync(absPath, "utf8");
        const stat = fs.statSync(absPath);
        return { content, hash: sha1(content), mtimeMs: stat.mtimeMs };
    } catch (err) {
        throw new Error(`[promptLoader] Failed to read prompt file at ${absPath}: ${err.message}`);
    }
}

function assertSafePromptPath(fileName) {
    if (!fileName || typeof fileName !== "string") {
        throw new Error(`[promptLoader] expected fileName string, got: ${String(fileName)}`);
    }
    if (fileName.includes("..") || path.isAbsolute(fileName)) {
        throw new Error(`[promptLoader] Unsafe prompt path detected: ${fileName}`);
    }
    if (!fileName.endsWith(".md")) {
        throw new Error(`[promptLoader] Only .md prompts allowed: ${fileName}`);
    }
}

function loadPrompt(fileName) {
    assertSafePromptPath(fileName);
    const absPath = path.resolve(PROMPTS_DIR, fileName);

    if (!absPath.startsWith(PROMPTS_DIR)) {
        throw new Error(`[promptLoader] Path traversal attempt: ${fileName}`);
    }

    const useCache = process.env.PROMPT_CACHE !== "0";
    if (useCache && cache.has(absPath)) {
        const cached = cache.get(absPath);
        if (process.env.FUNCTIONS_EMULATOR === "true") {
            const currentMtime = fs.statSync(absPath).mtimeMs;
            if (currentMtime === cached.mtimeMs) return cached;
        } else {
            return cached;
        }
    }

    const meta = readFileMeta(absPath);
    const result = { fileName, absPath, ...meta };
    if (useCache) cache.set(absPath, result);
    return result;
}

const CHAINS = {
    creative_detect: ["_rules.md", "creative_detect.md"],
    creative_audit: ["_rules.md", "creative_audit.md"],
    banner_upgrade: ["_rules.md", "banner_upgrade.md"],
    performance_csv: ["_rules.md", "performance_analysis_core.md", "deep_insights_structure.md", "benchmark_transparency.md", "csv_context_overrides.md"],
    performance_meta: [
        "_rules.md",
        "performance_analysis_core.md",
        "deep_insights_structure.md",
        "benchmark_transparency.md",
        "confidence_scoring.md",
        "budget_intelligence.md",
        "meta_context_overrides.md"
    ],
    // Quick analysis (bez papildus moduliem)
    performance_meta_quick: [
        "_rules.md",
        "performance_analysis_core.md",
        "meta_context_overrides.md"
    ],
    // Expanded chain as requested: Combines ALL capability modules (Core, Deep, Benchmarks, Creative, Strategy, Audio, Banners)
    performance_intelligence: [
        "_rules.md",
        "performance_analysis_core.md",
        "deep_insights_structure.md",
        "benchmark_transparency.md",
        "creative_audit.md",
        "strategy_analysis.md",
        "audio_analysis.md",
        "banner_upgrade.md",
        "performance_intelligence.md"
    ],
    strategy: ["_rules.md", "strategy_analysis.md"],
    audio_analysis: ["_rules.md", "audio_analysis.md"], // NEW: Audio prompt
};

// ✅ Truth Lock: always produce a valid JSON object for context
function normalizeExtraContext(extraContext) {
    if (extraContext === undefined || extraContext === null) return "{}";

    // If someone already passes an object
    if (typeof extraContext === "object") {
        try {
            return JSON.stringify(extraContext);
        } catch {
            return "{}";
        }
    }

    const s = String(extraContext).trim();
    if (!s) return "{}";

    // If it's already JSON-ish, keep as-is (do NOT parse here; prompts can include big JSON)
    if (s.startsWith("{") && s.endsWith("}")) return s;

    // Wrap plain text safely
    return JSON.stringify({ note: s });
}

function buildSystemPromptFromFiles({ files, extraContext = "{}" }) {
    if (!Array.isArray(files) || files.length === 0) {
        throw new Error("[promptLoader] buildSystemPromptFromFiles requires files array");
    }

    const parts = [];
    const meta = { filesLoaded: [] };

    for (const f of files) {
        const p = loadPrompt(f);
        parts.push(`---\n# PROMPT FILE: ${p.fileName}\n---\n${p.content}\n`);
        meta.filesLoaded.push(p.fileName);
    }

    const ctx = normalizeExtraContext(extraContext);

    // ✅ Always append context block (deterministic + testable)
    parts.push(`---\n# ANALYSIS CONTEXT (JSON)\n---\n${ctx}\n`);

    return {
        text: parts.join("\n"),
        metadata: {
            ...meta,
            timestamp: new Date().toISOString(),
        },
    };
}

function buildSystemPromptForChain({ chainKey, extraContext = "{}" }) {
    const files = CHAINS[chainKey];
    if (!files) {
        throw new Error(
            `[promptLoader] Unknown chainKey: ${chainKey}. Valid keys: ${Object.keys(CHAINS).join(", ")}`
        );
    }
    return buildSystemPromptFromFiles({ files, extraContext });
}

// Backward compat
function buildSystemPrompt({ analysisType, extraContext = "{}" }) {
    return buildSystemPromptForChain({ chainKey: analysisType, extraContext });
}

module.exports = {
    loadPrompt,
    buildSystemPromptForChain,
    buildSystemPrompt,
    CHAINS,
};
