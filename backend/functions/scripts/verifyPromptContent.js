// backend/functions/scripts/verifyPromptContent.js
const promptLoader = require("../promptLoader");

try {
    console.log("🔍 Building 'performance_csv' prompt chain...");

    const result = promptLoader.buildSystemPromptForChain({
        chainKey: "performance_csv",
        extraContext: { test: "verification_run" }
    });

    console.log("\n✅ Build Successful!");
    console.log(`Total Length: ${result.text.length} characters`);

    console.log("\n--- CHECKING FOR CRITICAL NEW INSTRUCTIONS ---");

    const checks = [
        { term: "Senior Stakeholder", desc: "Role Definition" },
        { term: "make NO CLAIMS without data", desc: "No Hallucination Rule" },
        { term: "Identifying Strengths (What is good)", desc: "New Segmentation Logic" },
        { term: "Step 2: The Meaning", desc: "Meaning Formula" },
        { term: "Step 3: Business Implication", desc: "Implication Formula" },
        { term: "FORBIDDEN for \"Actual Comparisons\"", desc: "Projected Impact Strictness" },
        { term: "Y-Axis: Must be scaled", desc: "Chart Config Rules" },
        { term: "CONCLUSION (Business Implication)", desc: "Deep Insights Conclusion Update" }
    ];

    let passed = 0;
    checks.forEach(check => {
        if (result.text.includes(check.term)) {
            console.log(`[PASS] Found: "${check.desc}"`);
            passed++;
        } else {
            console.error(`[FAIL] MISSING: "${check.desc}" (Expected text: "${check.term}")`);
        }
    });

    console.log(`\nResult: ${passed}/${checks.length} checks passed.`);

    if (passed === checks.length) {
        console.log("🟢 VERIFICATION PASSED");
    } else {
        console.log("🔴 VERIFICATION FAILED");
    }

} catch (error) {
    console.error("❌ Error building prompt:", error);
}
