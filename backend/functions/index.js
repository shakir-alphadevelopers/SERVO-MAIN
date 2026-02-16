// backend/functions/index.js
// Main entry point - FULLY REFACTORED with complete modular structure
// ✅ ALL functions extracted to modules except geminiAnalyzeMultiDimension (complex, tightly coupled)

const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const crypto = require("crypto");

// Initialize Firebase Admin immediately to prevent "no app" errors in modules
admin.initializeApp();

// Import existing analysis modules
const analysis = require("./analysis");
const { selectTopInsights, generateDataSufficiencyInsight } = require("./insightSelection");

// Import new modular structure
const workspaces = require("./modules/workspaces");
const billing = require("./modules/billing");
const ai = require("./modules/ai");
const beta = require("./modules/beta");

// Explicitly export scheduled functions if not covered by Object.assign
exports.aggregateGlobalPatternsJob = ai.aggregateGlobalPatternsJob;
// Note: We don't import db/now here to avoid triggering getters. Modules use getDb() internally.
const { setCors, readInput, cleanStr } = require("./modules/shared/cors");
const { consumeCredit } = require("./modules/shared/credits");
const { handleConsumptionError } = require("./modules/billing/helpers");
const { geminiApiKey, safeParseJson, GEMINI_TEXT_MODEL_PRIMARY } = require("./modules/ai/helpers");
const { validateImageSize, validateTextSize, truncateCsvRows, assertSize } = require("./modules/ai/validation");
const { buildAnalysisContext, buildCopilotSystemPrompt } = require("./modules/ai/context");
const { callGeminiTextAnalysisWithFallback, repairJsonWithGemini, callGeminiImageEdit } = require("./modules/ai/gemini");

// Secrets
const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");
const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");

// Fetch fallback
const fetchFn =
  globalThis.fetch ||
  (async (...args) => {
    const mod = await import("node-fetch");
    return mod.default(...args);
  });

// -----------------------------
// EXPORT WORKSPACE FUNCTIONS (from modules)
// -----------------------------
Object.assign(exports, workspaces);

// -----------------------------
// EXPORT BILLING FUNCTIONS (from modules)
// -----------------------------
Object.assign(exports, billing);

// -----------------------------
// EXPORT AI FUNCTIONS (from modules)
// -----------------------------
Object.assign(exports, ai);

// -----------------------------
// EXPORT BETA FUNCTIONS (from modules)
// -----------------------------
Object.assign(exports, beta);

// -----------------------------
// EXPORT ANALYTICS FUNCTIONS (from modules)
// -----------------------------
const analytics = require("./modules/analytics");
Object.assign(exports, analytics);

// -----------------------------
// EXPORT META AUTH FUNCTIONS
// -----------------------------
const metaAuth = require("./metaAuth");
Object.assign(exports, metaAuth);

// -----------------------------
// EXPORT META SYNC FUNCTIONS
// -----------------------------
const metaSync = require("./metaSync");
Object.assign(exports, metaSync);

// -----------------------------
// EXPORT META DATA FUNCTIONS
// -----------------------------
const metaData = require("./metaData");
Object.assign(exports, metaData);

// -----------------------------
// EXPORT META ACTIONS FUNCTIONS (Action Center)
// -----------------------------
const metaActions = require("./metaActions");
Object.assign(exports, metaActions);

// Note: scheduledMetaSync6Hours and testMetaApiCall are now exported via metaSync module above
// The old scheduledMetaSync and testMetaSync have been removed to avoid conflicts