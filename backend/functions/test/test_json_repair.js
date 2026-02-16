
// Mock required internal modules
const helpers = require('../modules/ai/helpers');
const { safeParseJson } = helpers;

// Simulation Runner
async function runJsonRepairTests() {
    console.log("🚀 Starting Safe Parse JSON Repair Tests...\n");

    const testCases = [
        {
            name: "Case 1: Trailing Commas",
            input: `{ "key": "value", "arr": [1, 2, 3,], }`,
            expectedValid: true
        },
        {
            name: "Case 2: Unclosed Object",
            input: `{ "key": "value", "obj": { "nested": 123 `,
            expectedValid: true
        },
        {
            name: "Case 3: Unclosed Array",
            input: `[ { "id": 1 }, { "id": 2 `,
            expectedValid: true
        },
        {
            name: "Case 4: Markdown Code Blocks",
            input: "```json\n{ \"valid\": true }\n```",
            expectedValid: true
        },
        {
            name: "Case 5: Garbage Text Prefix",
            input: "Here is the json: { \"data\": 123 }",
            expectedValid: true
        },
        {
            name: "Case 6: Deeply malformed (should fail)",
            input: "{ key: value }", // Invalid JSON (unquoted keys) - strict parse should fail, though simple parse might accept it depending on engine, but standard JSON.parse fails.
            expectedValid: false
        }
    ];

    let passed = 0;

    for (const test of testCases) {
        console.log(`🔹 Testing: ${test.name}`);
        console.log(`   Input: ${test.input.slice(0, 50)}...`);

        const result = safeParseJson(test.input);

        const matchesExpectation = result.ok === test.expectedValid;

        if (matchesExpectation) {
            console.log(`   ✅ PASS: Result OK? ${result.ok}`);
            if (result.ok) console.log(`      Data:`, JSON.stringify(result.data));
        } else {
            console.log(`   ❌ FAIL: Expected OK? ${test.expectedValid}, Got: ${result.ok}`);
            if (result.error) console.log(`      Error: ${result.error}`);
        }

        if (matchesExpectation) passed++;
        console.log('---');
    }

    console.log(`\n🎉 Test Summary: ${passed}/${testCases.length} Passed`);
}

// Run
runJsonRepairTests();
