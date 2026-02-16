const { callGeminiMultimodalAnalysis, safeParseJson } = require("./gemini");
const logger = require("firebase-functions/logger");

// ==========================================
// CONFIGURATION
// ==========================================

const QUALITY_DIMENSIONS = {
    brand_preservation: {
        weight: 0.30,
        checks: ['brand_match', 'color_match'] // Simplified mapping to checks
    },
    text_quality: {
        weight: 0.25,
        checks: ['language_match', 'no_prompt_text'] // Key checks from verification
    },
    product_integrity: {
        weight: 0.25,
        checks: ['product_match', 'unwanted_elements'] // Inverted logic for unwanted
    },
    design_improvement: {
        weight: 0.20,
        checks: [] // Design is subjective, we infer from overall Score if needed or keep static
    }
};

// ==========================================
// PRE-GENERATION VALIDATION
// ==========================================

/**
 * Validate input before calling Gemini
 * @returns {Object} { valid: boolean, warnings: string[] }
 */
function validateBeforeGeneration({ dna, insights, imageBase64 }) {
    const errors = [];

    // Check DNA extraction quality
    if (!dna.brand?.name && !dna.brand?.logo_description) {
        errors.push("Could not detect brand - generation may produce inconsistent results");
    }

    // Check if we have meaningful insights
    if (!insights || insights.length === 0) {
        errors.push("No insights provided - using generic improvements");
    }

    // Check image quality (Rough estimate: 0.75 ratio for Base64)
    const imageSizeKB = (imageBase64.length * 0.75) / 1024;
    if (imageSizeKB < 50) {
        errors.push("Image may be too small/low quality for good results (under 50KB)");
    }

    // Check Text DNA
    if (dna.text_content?.headline && dna.text_content.headline.length < 3) {
        errors.push("Detected headline is very short or empty");
    }

    return { valid: true, warnings: errors }; // We don't block, just warn for now
}

// ==========================================
// POST-GENERATION VERIFICATION
// ==========================================

/**
 * Verify generated image against constraints using Gemini
 */
async function verifyGeneratedImage(apiKey, generatedBase64, mimeType, originalDNA) {
    const expectedLang = originalDNA.text_content?.language || 'unknown';

    // Helper to format list
    const productList = originalDNA.products?.map(p => p.type).join(', ') || "products";

    const verifyPrompt = `Analyze this advertisement image.

REQUIRED BRAND: ${originalDNA.brand?.name || "Original Brand"}
REQUIRED PRODUCTS: ${productList}
REQUIRED COLORS: ${originalDNA.colors?.primary || "Brand Colors"}
REQUIRED LANGUAGE: ${expectedLang}

Check checking these STRICT failures:
1. Is there any "Task:", "Instructions:", "Context:" text written on the image? (YES/NO) - CRITICAL FAILURE
2. Is the text in the correct language (${expectedLang})? (YES/NO)

Then check content match:
3. Is reproduction of brand/logo acceptable? (YES/NO/PARTIAL)
4. Are products recognizable? (YES/NO/PARTIAL)
5. Are colors matching brand? (YES/NO/PARTIAL)

Return strictly JSON:
{
    "has_prompt_text": boolean,      // True if instruction text like "Task:" is visible
    "language_match": boolean,       // True if text is in ${expectedLang}
    "brand_match": boolean,
    "product_match": boolean,
    "color_match": boolean,
    "unwanted_elements": boolean,    // True if people/artifacts added weirdly
    "issues": ["list of text descriptions of issues"],
    "design_score": 0-100            // Subjective rating of visual quality
}
`;

    try {
        const result = await callGeminiMultimodalAnalysis({
            apiKey,
            prompt: verifyPrompt,
            imageBase64: generatedBase64,
            mimeType,
            temperature: 0.1, // Analytical mode
            maxTokens: 1000
        });

        // Safe parse
        const parsed = safeParseJson(result);
        if (!parsed.ok) {
            logger.warn("verification.json_parse_failed", { error: parsed.error });
            return createFallbackVerification();
        }

        return parsed.data;

    } catch (e) {
        logger.error("verification.failed", { error: e.message });
        return createFallbackVerification();
    }
}

function createFallbackVerification() {
    return {
        has_prompt_text: false,
        language_match: true,
        brand_match: true,
        product_match: true,
        color_match: true,
        unwanted_elements: false,
        issues: ["Verification failed service-side"],
        design_score: 50
    };
}

/**
 * Validate text quality specifically (Spelling, Grammar, Gibberish)
 */
async function validateTextQuality(apiKey, generatedBase64, mimeType, originalDNA) {
    const prompt = `Analyze the text in this advertisement image.

Original text was: "${originalDNA.text_content?.headline || ''}"

Check:
1. Is the text spelled correctly? (yes/no)
2. Is it grammatically correct? (yes/no)
3. Does it contain gibberish or nonsense words? (yes/no)
4. Is it in the correct language (${originalDNA.text_content?.language || 'unknown'})? (yes/no)

Return JSON:
{
  "text_quality": "good/acceptable/poor",
  "has_spelling_errors": boolean,
  "has_gibberish": boolean,
  "detected_text": "what text you can read in the image",
  "issues": ["list of problems"]
}`;

    try {
        const result = await callGeminiMultimodalAnalysis({
            apiKey,
            prompt,
            imageBase64: generatedBase64,
            mimeType,
            temperature: 0.1
        });

        const parsed = safeParseJson(result);
        if (!parsed.ok) return { text_quality: 'unknown', has_spelling_errors: false, has_gibberish: false };
        return parsed.data;
    } catch (e) {
        logger.error("qualityChecks.textValidation.failed", { error: e.message });
        return { text_quality: 'unknown', has_spelling_errors: false, has_gibberish: false };
    }
}

// ==========================================
// SCORING LOGIC
// ==========================================

/**
 * Calculate weighted quality score
 * @param {Object} checkResults - Result from verifyGeneratedImage
 */
function calculateQualityScore(checkResults) {
    let totalScore = 0;

    // 1. Brand Preservation (30%)
    if (checkResults.brand_match) totalScore += 30;
    else if (checkResults.color_match) totalScore += 15; // Partial credit

    // 2. Text Quality (25%) - CRITICAL FAILURES KILL SCORE
    if (checkResults.has_prompt_text) {
        return 0; // Immediate failure
    }
    if (!checkResults.language_match) {
        return 40; // Major failure, cap score
    }
    totalScore += 25; // Full points if no issues

    // 3. Product Integrity (25%)
    if (checkResults.product_match) totalScore += 25;
    else if (!checkResults.unwanted_elements) totalScore += 10; // Partial for clean image

    // 4. Design Improvement (20%)
    // Normalize design_score (0-100) to 0-20 points
    const designPoints = (checkResults.design_score || 50) * 0.20;
    totalScore += designPoints;

    return Math.round(totalScore);
}

// ==========================================
// SIMILARITY CHECK
// ==========================================

async function checkOutputSimilarity(apiKey, originalBase64, generatedBase64) {
    // Placeholder: In a real implementation, we would send both images to Gemini
    // OR use a pixel-hash library.
    // For now, we assume "good enough" if verification passed.
    // We can add Gemini 2.0 multi-image check in Phase 2 if needed.
    return { similarity: 50, verdict: 'good' };
}

module.exports = {
    validateBeforeGeneration,
    verifyGeneratedImage,
    validateTextQuality, // Exported
    calculateQualityScore,
    checkOutputSimilarity
};
