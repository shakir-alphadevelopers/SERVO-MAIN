// backend/functions/testPrompts.js
/* eslint-disable no-console */

const fs = require("fs");
const path = require("path");
const promptLoader = require("./promptLoader");

const PROMPTS_DIR = path.join(__dirname, "prompts");

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

function fileExists(rel) {
    const p = path.join(PROMPTS_DIR, rel);
    return fs.existsSync(p);
}

function run() {
    console.log("🔎 Testing prompt chains...");

    const chains = promptLoader.CHAINS;
    const keys = Object.keys(chains);

    assert(keys.length > 0, "No CHAINS found in promptLoader");

    for (const key of keys) {
        const files = chains[key];
        assert(Array.isArray(files) && files.length > 0, `Chain "${key}" is empty`);

        // 1) Must start with _rules.md (your standard)
        assert(files[0] === "_rules.md", `Chain "${key}" must start with _rules.md`);

        // 2) All files must exist
        for (const f of files) {
            assert(fileExists(f), `Missing prompt file for chain "${key}": ${f}`);
        }

        // 3) Build test
        const extraContext = JSON.stringify({ test: true, chainKey: key });
        const built = promptLoader.buildSystemPromptForChain({ chainKey: key, extraContext });

        assert(typeof built?.text === "string" && built.text.length > 50, `Build failed for "${key}"`);
        assert(built.text.includes("# PROMPT FILE: _rules.md"), `Missing _rules.md marker in "${key}"`);
        assert(built.text.includes("# ANALYSIS CONTEXT (JSON)"), `Missing context block in "${key}"`);
        assert(built.text.includes(extraContext), `Context not injected for "${key}"`);

        console.log(`✅ ${key} (${files.length} files) OK`);
    }

    console.log("🎉 All prompt chains validated successfully.");
}

run();
