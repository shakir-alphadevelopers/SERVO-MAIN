
// Mock external dependencies
const logger = {
    info: (msg, meta) => console.log(`[INFO] ${msg}`, meta || ''),
    warn: (msg, meta) => console.warn(`[WARN] ${msg}`, meta || ''),
    error: (msg, meta) => console.error(`[ERROR] ${msg}`, meta || '')
};
const functions = require('firebase-functions');
// Mock globally for the module
global.logger = logger;

// Minimal mock of internal modules if verify search is standalone
// However, we want to test the REAL modules.
// We need to setup environment variables for the API key if running locally.

const { callGeminiWithSearch } = require('../modules/ai/gemini');
const { conductMarketResearch } = require('../modules/ai/benchmarks');
const { getCachedBenchmarks, cacheBenchmarks } = require('../modules/ai/benchmarks');

async function testSearchFlow() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("❌ GEMINI_API_KEY environment variable is missing.");
        console.error("   Run with: GEMINI_API_KEY=your_key node backend/functions/test_search_flow.js");
        process.exit(1);
    }

    console.log("🚀 Starting Search & Benchmark Flow Test...\n");

    // 1. Test Search Integration
    console.log("🔹 STEP 1: Testing Real-time Search (conductMarketResearch)");
    const industry = "E-commerce";
    const region = "Latvia";

    try {
        console.log(`   Searching benchmarks for: ${industry} / ${region}...`);
        const startTime = Date.now();

        // THIS CALLS GOOGLE SEARCH VIA GEMINI
        const benchmarks = await conductMarketResearch({
            apiKey,
            industry,
            region
        });

        const elapsed = (Date.now() - startTime) / 1000;
        console.log(`   ✅ Search Complete in ${elapsed.toFixed(1)}s`);
        console.log("   RESULTS:", JSON.stringify(benchmarks, null, 2));

        // Validations
        if (typeof benchmarks.cpa === 'number' && typeof benchmarks.ctr === 'number') {
            console.log("   ✅ Structure Validated: JSON with numbers.");
        } else {
            console.error("   ❌ Invalid Structure:", benchmarks);
        }

        // 2. Test Caching
        console.log("\n🔹 STEP 2: Testing Cache Integration");
        const cachedBefore = getCachedBenchmarks(industry, region);
        if (!cachedBefore) {
            console.log("   Cache is empty (expected). Caching now...");
            cacheBenchmarks(industry, region, benchmarks);
            const cachedAfter = getCachedBenchmarks(industry, region);
            if (cachedAfter && cachedAfter._source === 'cache') {
                console.log("   ✅ Cache Write/Read Successful!");
            } else {
                console.error("   ❌ Cache Failed.");
            }
        } else {
            console.log("   Found existing cache (unexpected for fresh run but ok).");
        }

    } catch (error) {
        console.error("❌ Search Test Failed:", error.message);
        if (error.status === 400 && error.message.includes("tool")) {
            console.error("   Reason: Your API Key might not have access to Google Search groundings (v1beta).");
        }
    }
}

testSearchFlow();
