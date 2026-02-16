const fetch = require('node-fetch');

const FUNCTIONS_BASE = "http://localhost:5001/gen-lang-client-0164773555/us-central1"; // Adjust for local vs prod
const TEST_UID = "test-user-id";
const TEST_WORKSPACE = "test-workspace-id";

async function testAnalysis(label) {
    console.log(`[${label}] Starting request...`);
    const res = await fetch(`${FUNCTIONS_BASE}/geminiAnalyzeImage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            uid: TEST_UID,
            workspaceId: TEST_WORKSPACE,
            imageBase64: "...", // small dummy
            mimeType: "image/png",
            context: { product: "Test", audience: "Test", offer: "Test" },
            language: "EN"
        })
    });
    console.log(`[${label}] Status: ${res.status}`);
    const data = await res.json();
    console.log(`[${label}] Response:`, JSON.stringify(data).slice(0, 100));
}

async function runConcurrencyTest() {
    console.log("--- Concurrency Test (5 parallel) ---");
    // Assuming limit is 1 for this test
    await Promise.all([
        testAnalysis("Req 1"),
        testAnalysis("Req 2"),
        testAnalysis("Req 3"),
        testAnalysis("Req 4"),
        testAnalysis("Req 5")
    ]);
}

// runConcurrencyTest();
