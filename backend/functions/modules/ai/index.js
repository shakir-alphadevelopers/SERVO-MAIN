// backend/functions/modules/ai/index.js
// AI module - exports all Gemini AI functions
// COMPLETE IMPLEMENTATION - ALL FUNCTIONS

const image = require("./image");
const csv = require("./csv");
const multiDimension = require("./multiDimension");
const legacy = require("./legacy");
const creative = require("./creative");
const chat = require("./chat");
const embeddings = require("./embeddings");
const synthesis = require("./synthesis");
const simulation = require("./simulation");
const audit = require("./audit");
const auditChat = require("./auditChat");

const learningEndpoints = require("./learningEndpoints");
const debugLearning = require("./debugLearning");

module.exports = {
    // Debug Endpoints
    debugLearningSystem: debugLearning.debugLearningSystem,
    cleanupDebugMemories: debugLearning.cleanupDebugMemories,

    // Synthesis (New Architecture)
    geminiSynthesizeReport: synthesis.geminiSynthesizeReport,
    geminiSynthesizeReportStream: synthesis.geminiSynthesizeReportStream,

    // Image Analysis
    geminiAnalyzeImage: image.geminiAnalyzeImage,

    // CSV Analysis
    geminiAnalyzeCsv: csv.geminiAnalyzeCsv,
    geminiAnalyzeCsvBatch: csv.geminiAnalyzeCsvBatch,

    // Multi-Dimension Analysis
    geminiAnalyzeMultiDimension: multiDimension.geminiAnalyzeMultiDimension,

    // Legacy Analysis
    geminiAnalyze: legacy.geminiAnalyze,

    // Creative Functions
    detectCreativeContext: creative.detectCreativeContext,
    generateUpgradedBanner: creative.generateUpgradedBanner,
    generateBannerSize: creative.generateBannerSize,

    // Chat
    chat: chat.chat,

    // Embeddings
    geminiGenerateEmbedding: embeddings.geminiGenerateEmbedding,

    geminiSimulate: simulation.geminiSimulate,

    // Audit Search (Autonomous Analysis)
    auditSearch: audit.auditSearch,
    auditDeepDive: auditChat.auditDeepDive,

    // Learning & Self-Improvement
    ...learningEndpoints,

    // Legacy aliases
    analyzeCreative: image.geminiAnalyzeImage,
    analyzeCsv: csv.geminiAnalyzeCsv,
    analyzeMeta: legacy.geminiAnalyze,
    analyzeStrategy: legacy.geminiAnalyze, // Kept for backward compat, but legacy.js now routes to simulation.js if task="runAiSimulation"
    analyzeStrategyNew: simulation.geminiSimulate
};
