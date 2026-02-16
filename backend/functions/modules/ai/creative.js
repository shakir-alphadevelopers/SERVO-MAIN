// backend/functions/modules/ai/creative.js
// Creative functions: Banner Upgrade and Context Detection
// REFACTORED: Clean Architecture, DRY, Stronger Validation

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");

// Local Imports
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { geminiApiKey, safeParseJson } = require("./helpers");
const { validateImageSize, assertSize } = require("./validation");
const { buildAnalysisContext } = require("./context");
const { repairJsonWithGemini, callGeminiImageEdit, callGeminiMultimodalAnalysis } = require("./gemini");
const { getEnhancedContext } = require("./learningEndpoints.js");
const { getSystemPrompt } = require("../../analysis"); // Fixed import
const sharp = require("sharp"); // Added for canvas resizing

// New Imports
const {
  validateBeforeGeneration,
  verifyGeneratedImage,
  validateTextQuality, // Imported
  calculateQualityScore,
  checkOutputSimilarity
} = require("./qualityChecks");

// ==========================================
// CONFIGURATION
// ==========================================

const CONFIG = {
  TIMEOUTS: {
    UPGRADE: 180, // 3 minutes for 3-step hybrid process
    DETECT: 60,
  },
  MEMORY: {
    UPGRADE: "2GiB",
    DETECT: "1GiB",
  },
  GENERATION: {
    TEMP: 0.7,
    TOKENS: 500,
  },
  DETECT: {
    TEMP: 0.1,
    TOKENS: 1500,
  }
};

// ==========================================
// HELPERS
// ==========================================

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.statusCode = 400;
  }
}

/**
 * Validates existence of required fields in request body
 * @param {Object} body - Request body
 * @param {string[]} fields - Required field names
 */
const validateRequest = (body, fields) => {
  const missing = fields.filter(f => !body?.[f]);
  if (missing.length > 0) {
    throw new ValidationError(`Missing required fields: ${missing.join(", ")}`);
  }
};

/**
 * Standardized Request Handler Wrapper (DRY)
 * Handles CORS, Methods, IDs, Credits, and Error Responses
 */
const withRequestHandler = (options, handler) =>
  onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: options.timeout, memory: options.memory },
    async (req, res) => {
      setCors(req, res);
      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

      const requestId = req.headers["x-request-id"] || crypto.randomUUID();
      const { uid, workspaceId } = req.body || {};

      try {
        // 1. Basic Auth / Context Validation
        validateRequest(req.body, ["uid", "workspaceId"]);

        // 2. Credit Consumption
        try {
          await consumeCredit(uid, workspaceId);
        } catch (e) {
          return handleConsumptionError(e, res);
        }

        // 3. API Key Check
        const apiKey = geminiApiKey.value();
        if (!apiKey) throw new Error("Missing GEMINI_API_KEY secret");

        // 4. Execute Logic
        return await handler({ req, res, requestId, apiKey, body: req.body });

      } catch (e) {
        logger.error(`Request failed: ${req.url}`, { requestId, error: e.message, stack: e.stack });

        const status = e.statusCode || 500;
        const message = e.message || "Internal Server Error";

        return res.status(status).json({ error: message, details: e.details });
      }
    }
  );

// ==========================================
// CORE LOGIC
// ==========================================

/**
 * Extract all visual elements from the original image (The "DNA")
 */
async function extractImageDNA(apiKey, imageBase64, mimeType) {
  const analysisPrompt = `You are a visual analyst. Extract EVERY detail from this advertisement image.

Return a detailed JSON object:
{
    "brand": {
        "name": "exact brand name visible",
        "logo_description": "detailed description of logo (shape, colors, position)",
        "logo_position": "top-left/center/etc"
    },
    "products": [
        {
            "name": "product name if visible",
            "type": "box/vial/bottle/tube/etc",
            "color": "exact colors",
            "position": "where in image",
            "size": "dominant/medium/small"
        }
    ],
    "colors": {
        "primary": "#hexcode or color name",
        "secondary": "#hexcode",
        "background": "#hexcode",
        "text_colors": ["#hex1", "#hex2"]
    },
    "text_content": {
        "headline": "exact text",
        "subheadline": "exact text if present",
        "body": "any other text",
        "language": "detected language"
    },
    "layout": {
        "structure": "description of layout",
        "visual_hierarchy": "what's most prominent"
    },
    "style": {
        "aesthetic": "modern/classic/playful/professional/etc",
        "mood": "energetic/calm/trustworthy/etc"
    }
}

Be extremely precise - this will be used to recreate the image.`;

  const result = await callGeminiMultimodalAnalysis({
    apiKey,
    prompt: analysisPrompt,
    imageBase64,
    mimeType,
    temperature: 0.1, // Low temperature for accuracy
    maxTokens: 2000
  });

  return safeParseJson(result);
}

/**
 * Verify generated image contains required elements
 */
// verifyGeneratedImage moved to qualityChecks.js

/**
 * Generate actionable text recommendations
 */
async function generateTextRecommendations(apiKey, imageDNA, analysisContext) {
  const prompt = `Based on this analysis, provide specific actionable recommendations:

Current headline: "${imageDNA.text_content?.headline || 'Unknown'}"
Priority action: ${analysisContext.priorityAction || 'Improve visual hierarchy'}

Return JSON:
{
    "headline": {
        "current": "current text",
        "suggested": "improved text in same language",
        "reason": "why this is better"
    },
    "cta": {
        "add": true/false,
        "text": "suggested CTA text",
        "color": "suggested color",
        "position": "where to place"
    },
    "layout_changes": [
        "specific change 1",
        "specific change 2"
    ],
    "quick_wins": [
        "easy improvement 1",
        "easy improvement 2"
    ]
}`;

  const result = await callGeminiMultimodalAnalysis({
    apiKey,
    prompt,
    temperature: 0.3
  });

  return safeParseJson(result).data || {};
}

/**
 * Validation to prevent conflicting or overwhelming instructions
 */
function validateInstructions(insights) {
  const warnings = [];

  // Check for conflicting instructions
  const hasSimplify = insights.some(i => i.toLowerCase().includes('simplify') || i.toLowerCase().includes('reduce'));
  const hasAdd = insights.some(i => i.toLowerCase().includes('add'));

  if (hasSimplify && hasAdd) {
    warnings.push("Conflicting instructions: both simplify AND add elements requested");
  }

  // Limit to 3 instructions max
  if (insights.length > 3) {
    warnings.push(`Too many instructions (${insights.length}). Limiting to top 3.`);
    return {
      validatedInsights: insights.slice(0, 3),
      warnings
    };
  }

  return { validatedInsights: insights, warnings };
}

/**
 * Construct a highly specific prompt for banner upgrades
 * SIMPLIFIED VERSION: Markdown headers removed to prevent prompt leakage
 */
function buildUpgradePrompt({ dna, insights, targetLanguage, priorityAction }) {
  const isLatvian = targetLanguage?.toLowerCase().includes('lv') ||
    dna.text_content?.language?.toLowerCase().includes('lv');

  // Identify the SINGLE most important change
  const primaryChange = priorityAction || insights[0] || "Improve visual hierarchy";

  // Separate changes into MUST DO vs NICE TO HAVE
  const mustDo = insights.slice(0, 2); // Max 2 critical changes
  const niceToHave = insights.slice(2); // Rest are optional

  const currentHeadline = dna.text_content?.headline || "";
  const brandName = dna.brand?.name || "";
  const logoPos = dna.brand?.logo_position || "keep original (do not move)";
  const primaryColor = dna.colors?.primary || "";

  return `Edit this advertisement banner.

LANGUAGE: ${isLatvian ? 'Keep ALL text in LATVIAN. Do NOT translate.' : 'Keep original language.'}

STRICT PRESERVATION (DO NOT CHANGE):
- Logo position: Keep "${brandName}" logo in its CURRENT position (${logoPos}) - DO NOT MOVE
- Product appearance: Keep product packaging EXACTLY as shown
- Brand colors: ${primaryColor}
- URL/Website: Keep as shown if present

PRIMARY CHANGE (MUST DO):
${primaryChange}

SECONDARY CHANGES (IF POSSIBLE):
${mustDo.map(i => `- ${i}`).join('\n')}

DO NOT:
- Duplicate or repeat text (CRITICAL)
- Move the logo to a different position
- Add English text
- Distort products
- Add people or faces

Generate the improved banner with these changes.`;
}

/**
 * Construct a PROFESSIONAL REDESIGN prompt (More aggressive layout changes)
 */
function buildProfessionalRedesignPrompt({ dna, insights, targetLanguage }) {
  const isLatvian = targetLanguage?.toLowerCase().includes('lv') ||
    dna.text_content?.language?.toLowerCase().includes('lv');

  const brandName = dna.brand?.name || "the brand";
  const products = dna.products?.map(p => p.type).join(', ') || "products";
  const primaryColor = dna.colors?.primary || "brand colors";
  const logoPos = dna.brand?.logo_position || "top or prominent position";

  // Filter insights for the most important ones
  const keyInsights = insights.slice(0, 4);

  return `Create a PROFESSIONAL advertisement banner redesign.

BRAND IDENTITY TO KEEP:
- Brand: ${brandName}
- Logo: Use the exact logo from the original
- Products: ${products} (keep recognizable but arrange professionally)
- Brand color: ${primaryColor}


LANGUAGE: ${isLatvian ? 'ALL text MUST be in LATVIAN. Do NOT translate.' : 'Keep original language'}

## CRITICAL TEXT PRESERVATION
${isLatvian ? `
⚠️ LATVIAN TEXT - COPY EXACTLY, DO NOT MODIFY:
- Original headline: "${dna.text_content?.headline || ''}"
- You may create a NEW benefit-focused headline, but it MUST be grammatically correct Latvian
- If you cannot write correct Latvian, keep the original headline exactly as shown
- CTA button text: "Uzzināt vairāk" (NOT "Uzzinat Vairak" or any misspelling)
` : ''}

## STRICT SPELLING RULES
- DO NOT invent new words
- DO NOT misspell Latvian words
- Latvian special characters MUST be correct: ā, č, ē, ģ, ī, ķ, ļ, ņ, š, ū, ž
- If unsure about spelling, use the ORIGINAL text exactly

DESIGN REQUIREMENTS:
1. LAYOUT: Clean, modern, with clear visual hierarchy
   - Logo at top (${logoPos})
   - Bold headline below logo or prominent
   - Supporting text/benefits in middle
   - Products arranged neatly (not cluttered)
   - CTA button at bottom

2. BACKGROUND: Clean gradient or solid color (light preferred)
   - NO busy backgrounds
   - NO clutter
   - Professional, airy feel

3. TYPOGRAPHY:
   - Large, bold headline (benefit-focused)
   - Clear, readable supporting text
   - High contrast for readability

4. CTA BUTTON:
   - Prominent, high-contrast
   - Action-oriented text
   - Bottom center or bottom of content area

5. PRODUCTS:
   - Arrange 2-3 hero products neatly
   - Professional product photography style
   - Clear spacing between items

STYLE REFERENCE:
- Modern pharmaceutical/healthcare advertising
- Clean, trustworthy, professional
- Similar to Apple or premium brand aesthetics

SPECIFIC IMPROVEMENTS TO MAKE:
${keyInsights.map(i => `- ${i}`).join('\n')}

DO NOT:
- Make cluttered or busy designs
- Use low contrast text
- Translate Latvian to English
- Distort product packaging
- Duplicate text

Generate a PROFESSIONAL, HIGH-QUALITY advertisement that looks like it was designed by a professional agency.`;
}

/**
 * Fix spelling and grammar in extracted text (Pre-generation)
 */
async function correctTextSafely(apiKey, text, language) {
  if (!text || text.length < 3) return text;

  const isLV = language?.toLowerCase().includes('lv');
  const langName = isLV ? "Latvian" : "English";

  const prompt = `Fix any spelling or grammar errors in this ${langName} text.
  
  RULES:
  1. Fix typos and missing diacritics (letters with marks).
  2. Do NOT change the meaning or words, only fix spelling.
  3. If the text is already correct, return it exactly as is.
  4. Output ONLY the corrected text.
  
  Text to fix: "${text}"`;

  try {
    const { callGeminiTextAnalysisWithFallback } = require("./gemini");
    const corrected = await callGeminiTextAnalysisWithFallback({
      apiKey,
      prompt,
      temperature: 0.1 // Exact mode
    });
    return corrected.replace(/^"|"$/g, '').trim(); // Remove quotes if added
  } catch (e) {
    logger.warn("creative.text_correction.failed", { error: e.message });
    return text; // Fallback to original
  }
}

/**
 * Resize and pad image to target dimensions (Outpainting prep)
 */
async function resizeCanvas(base64String, targetW, targetH) {
  const buffer = Buffer.from(base64String, 'base64');

  // Create a blurred background version to fill the empty space (helps AI blend)
  // or just use white/black. Blurred is often better for ads.
  // For simplicity and brand safety, let's use a blurred version of the original extended.

  const original = sharp(buffer);
  const metadata = await original.metadata();

  // Create the canvas
  const canvas = await sharp({
    create: {
      width: targetW,
      height: targetH,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 } // White background default
    }
  })
    .composite([{
      input: buffer,
      gravity: 'center' // Place original in center
    }])
    .png()
    .toBuffer();

  return canvas.toString('base64');
}

/**
 * Banner Upgrade Handler (2-Step: Brain -> Artist)
 */
exports.generateUpgradedBanner = withRequestHandler(
  { timeout: CONFIG.TIMEOUTS.UPGRADE, memory: CONFIG.MEMORY.UPGRADE },
  async ({ res, requestId, apiKey, body }) => {

    validateRequest(body, ["imageBase64", "mimeType"]);

    let {
      imageBase64,
      mimeType,
      prompt: userPrompt,
      auditResult,
      upgradeBrief,
      market,
      goal,
      targetLanguage,
      aspectRatio,
      redesignMode = 'moderate' // Default to moderate
    } = body;

    // Resilience: Build brief if missing
    if (!upgradeBrief && market && goal) {
      upgradeBrief = { market, goal, targetLanguage };
    }

    if (!auditResult && (!upgradeBrief?.goal || !upgradeBrief?.market)) {
      throw new ValidationError("Missing Context: Upgrades require Audit Result or detailed Upgrade Brief.");
    }

    assertSize(imageBase64);

    // --- STEP 1: EXTRACT DNA (Visual Analysis) ---
    logger.info("creative.upgrade.step1_extract_dna", { requestId });
    let imageDNA = { data: {} };
    try {
      const dnaResult = await extractImageDNA(apiKey, imageBase64, mimeType);
      if (dnaResult.ok) imageDNA.data = dnaResult.data;
    } catch (e) {
      logger.warn("creative.upgrade.dna_failed", { error: e.message });
      // Fallback: Continue with empty DNA, generation effectively becomes "blind" but recommendations still work
    }

    const dna = imageDNA.data || {};

    // --- STEP 1.5: TEXT CORRECTION (New) ---
    // If we have text, let's fast-check its spelling before forcing the AI to use it
    if (dna.text_content?.headline) {
      const detectedLang = dna.text_content?.language || targetLanguage || "en";
      logger.info("creative.upgrade.correcting_text", { lang: detectedLang });

      const [fixedHeadline, fixedBody] = await Promise.all([
        correctTextSafely(apiKey, dna.text_content.headline, detectedLang),
        dna.text_content.body ? correctTextSafely(apiKey, dna.text_content.body, detectedLang) : Promise.resolve("")
      ]);

      // Update DNA with corrected values so the prompt uses good text
      dna.text_content.headline = fixedHeadline;
      if (dna.text_content.body) dna.text_content.body = fixedBody;
    }

    // --- CONTEXT PREP ---
    const analysisContext = buildAnalysisContext({
      requestId,
      source: "creative",
      step: "banner_upgrade",
      auditResult: auditResult || null,
      upgradeBrief: upgradeBrief || null,
      userInstructions: userPrompt || null,
    });

    // --- STEP 2: PRE-GENERATION VALIDATION ---
    const validation = validateBeforeGeneration({ dna, insights: auditResult?.suggested_edits, imageBase64 });
    logger.info("creative.validation", { valid: validation.valid, warnings: validation.warnings });

    // --- STEP 3: LEARNING & PROMPTING ---
    // (Context building kept same)
    const { contextString, memoriesUsed = [] } = await getEnhancedContext({
      apiKey,
      userId: body.uid,
      workspaceId: body.workspaceId,
      query: Array.isArray(userPrompt) ? userPrompt.join(' ') : (userPrompt || upgradeBrief?.goal || "Upgrade banner"),
      actionType: 'creative_generation',
      language: dna.text_content?.language || targetLanguage || 'en'
    });

    // --- STEP 4: MULTI-PASS GENERATION LOOP ---
    logger.info("creative.upgrade.loop_start", { requestId });

    let upgradedBase64 = null;
    let strictImagePrompt = "";
    let qualityCheck = null;
    let generationError = null;
    let attempt = 0;
    const MAX_ATTEMPTS = 2; // Retry once

    while (attempt < MAX_ATTEMPTS && !upgradedBase64) {
      attempt++;
      try {
        const insights = auditResult?.suggested_edits?.map(e => e.edit) || [];
        if (userPrompt) insights.push(userPrompt);

        // Adaptive prompt on retry
        if (attempt > 1) {
          insights.push("CRITICAL: Do NOT add any instruction text to the image. Keep strictly to visual design.");
        }

        // Validate and filter instructions
        const { validatedInsights } = validateInstructions(insights);

        strictImagePrompt = buildUpgradePrompt({
          dna: dna,
          insights: validatedInsights,
          targetLanguage: targetLanguage,
          priorityAction: insights[0] // Use first insight as priority
        });

        const generatedBase64 = await callGeminiImageEdit({
          apiKey,
          imageBase64,
          mimeType,
          prompt: strictImagePrompt,
          aspectRatio,
          editMode: redesignMode === 'professional' ? 'professional' : 'upgrade'
        });

        logger.info("creative.upgrade.prompt_debug", {
          mode: redesignMode,
          prompt: strictImagePrompt,
          insights: validatedInsights
        });

        // --- STEP 5: QUALITY CHECK (Per Attempt) ---
        if (generatedBase64) {
          logger.info("creative.upgrade.quality_check", { attempt, requestId });

          const checks = await verifyGeneratedImage(apiKey, `data:${mimeType};base64,${generatedBase64}`, mimeType, dna);
          const score = calculateQualityScore(checks);

          qualityCheck = { ...checks, score, verdict: score >= 70 ? 'good' : 'poor' };

          logger.info("creative.quality.result", { attempt, score, checks });

          // CRITICAL FAILURE: Prompt text leaked or wrong language
          if (checks.has_prompt_text || !checks.language_match) {
            logger.warn("creative.upgrade.rejected", { reason: "Text leakage or language mismatch", attempt });
            // Clear result to force retry or fail
            generationError = "Generation rejected: Output contained instruction text or wrong language.";
            // Do NOT set upgradedBase64
          }
          // SCORE CHECK
          else if (score >= 60) {
            upgradedBase64 = generatedBase64; // Accept it!
          } else {
            logger.warn("creative.upgrade.low_score", { score, attempt });
            generationError = `Quality score too low (${score}). Issues: ${checks.issues?.join(', ')}`;
          }

          // TEXT QUALITY CHECK (New Strictness)
          if (!generationError && upgradedBase64) {
            const textValidation = await validateTextQuality(apiKey, upgradedBase64, mimeType, dna);
            if (textValidation.has_gibberish || textValidation.has_spelling_errors) {
              logger.warn("creative.upgrade.text_rejected", {
                attempt,
                issues: textValidation.issues,
                detected: textValidation.detected_text
              });

              generationError = `Text quality check failed: ${textValidation.issues?.join(', ') || "Contains gibberish"}`;
              upgradedBase64 = null; // Reject result
              qualityCheck.verdict = 'poor'; // Downgrade verdict
            }
          }
        }

      } catch (e) {
        logger.error("creative.upgrade.generation_failed", { attempt, error: e.message });
        generationError = e.message;
      }
    }

    // --- STEP 6: RECOMMENDATIONS (Always) ---
    logger.info("creative.upgrade.step6_recommendations", { requestId });
    let recommendations = {};
    try {
      recommendations = await generateTextRecommendations(apiKey, dna, analysisContext);
    } catch (e) {
      recommendations = {
        quick_wins: ["Ensure logo is visible", "Add clear Call to Action"],
        layout_changes: ["Simplify background"]
      };
    }

    return res.json({
      // Image result (nullable if failed)
      upgradedImageBase64: upgradedBase64 ? `data:${mimeType};base64,${upgradedBase64}` : null,
      generatedPrompt: strictImagePrompt,
      generationError: upgradedBase64 ? null : generationError, // Clear error if we eventually succeeded

      // Quality info
      qualityCheck: qualityCheck,
      qualityWarning: (qualityCheck && qualityCheck.score < 70)
        ? "⚠️ Generated image may not match original brand perfectly. Review carefully."
        : null,

      // Always include actionable recommendations
      recommendations: recommendations,

      // Original DNA for reference
      originalImageDNA: dna,

      // Learning metadata
      memoriesUsed: memoriesUsed
    });
  }
);

/**
 * Creative Context Detection Handler
 */
exports.detectCreativeContext = withRequestHandler(
  { timeout: CONFIG.TIMEOUTS.DETECT, memory: CONFIG.MEMORY.DETECT },
  async ({ res, requestId, apiKey, body }) => {

    validateRequest(body, ["imageBase64", "mimeType"]);

    const { imageBase64, mimeType } = body;
    validateImageSize(imageBase64);

    const analysisContext = buildAnalysisContext({ requestId, source: "creative", step: "detect" });

    const { text: prompt, metadata } = getSystemPrompt({
      type: "detectCreative",
      extraContext: JSON.stringify(analysisContext, null, 2),
      requestId,
    });

    logger.info("creative.detect.start", { requestId, ...metadata });

    let text;
    try {
      text = await callGeminiMultimodalAnalysis({
        apiKey,
        prompt,
        imageBase64,
        mimeType,
        temperature: CONFIG.DETECT.TEMP,
        maxTokens: CONFIG.DETECT.TOKENS
      });
    } catch (geminiError) {
      logger.error("creative.detect.gemini_failed", {
        requestId,
        error: geminiError.message
      });
      throw new Error(`Gemini API failed: ${geminiError.message}`);
    }

    if (!text || text.length < 10) {
      logger.error("creative.detect.empty_response", {
        requestId,
        responseLength: text?.length || 0,
        responsePreview: text?.substring(0, 100)
      });
      throw new Error(`Empty or too short Gemini response (${text?.length || 0} chars)`);
    }

    logger.info("creative.detect.raw_response", {
      requestId,
      length: text.length,
      preview: text.substring(0, 200)
    });

    // JSON Parsing Logic
    let parsed = safeParseJson(text);
    if (!parsed.ok) {
      const repaired = await repairJsonWithGemini({ apiKey, brokenText: parsed.candidate || text });
      parsed = safeParseJson(repaired);
    }

    if (!parsed.ok) {
      throw new Error(`Failed to parse detection result: ${parsed.error || "Unknown error"}`);
    }

    const data = parsed.data || {};
    return res.status(200).json({
      detectedLanguage: data.detectedLanguage || "unknown",
      confidence: data.confidence ?? 0,
      textPresent: !!data.textPresent,
      textDensity: data.textDensity || "low",
      notes: data.notes || "",
    });
  }
);

const RATIO_SPECIFIC_INSTRUCTIONS = {
  '9:16': 'Stack elements vertically. Headline at TOP, product in MIDDLE, CTA at BOTTOM. Logo in top-left corner.',
  '1:1': 'Center the key message. Product on one side, text on other. Balanced composition.',
  '1.91:1': 'Horizontal layout. Product LEFT, text RIGHT. Or full-width headline with product below.',
  '4:5': 'Slight vertical emphasis. Product prominent in center, headline above.',
  '16:9': 'Wide cinematic feel. Product LEFT or RIGHT third, text in remaining space.',
  '2:3': 'Tall format for Pinterest. Eye-catching headline at top, product fills middle.'
};

/**
 * Generate banner in specific size/ratio
 * Uses AI to intelligently crop/resize/adapt the banner
 */
exports.generateBannerSize = withRequestHandler(
  { timeout: 120, memory: "2GiB" },
  async ({ res, requestId, apiKey, body }) => {

    validateRequest(body, ["imageBase64", "mimeType", "targetWidth", "targetHeight", "ratio"]);

    // eslint-disable-next-line
    const { imageBase64, mimeType, targetWidth, targetHeight, ratio } = body;

    assertSize(imageBase64);

    // PRE-PROCESSING: Resize canvas using Sharp (Outpainting prep)
    // This gives the AI the correct "box" to fill
    let resizedBase64 = imageBase64;
    try {
      resizedBase64 = await resizeCanvas(imageBase64, parseInt(targetWidth), parseInt(targetHeight));
    } catch (e) {
      logger.warn("generateBannerSize.sharp_failed", { error: e.message });
      // Fallback to original (will result in wrong size output, but better than crash)
    }

    const ratioNotes = RATIO_SPECIFIC_INSTRUCTIONS[ratio] || `Adapt layout to ${ratio} aspect ratio.`;

    // Build prompt for intelligent resizing
    // Added Strict Language Rule
    const resizePrompt = `Adapt this advertisement banner to a ${ratio} aspect ratio (${targetWidth}x${targetHeight} pixels).

SPECIFIC LAYOUT INSTRUCTIONS:
${ratioNotes}

CRITICAL RULES:
1. Keep ALL brand elements (logo, colors, products) visible and prominent
2. Keep the main message/headline fully readable
3. Adjust layout to fit the new ratio while maintaining visual hierarchy
4. Do NOT crop out any important elements
5. Do NOT add new elements or change the message
6. Maintain the same visual style and brand identity
7. ⛔️ DO NOT TRANSLATE TEXT. Keep original language exactly.

Generate the adapted banner image filling the entire ${targetWidth}x${targetHeight} canvas.`;

    try {
      const generatedBase64 = await callGeminiImageEdit({
        apiKey,
        imageBase64: resizedBase64, // Use the pre-resized canvas
        mimeType,
        prompt: resizePrompt,
        aspectRatio: ratio,
        editMode: 'transform' // Force layout restructuring
      });

      return res.json({
        imageBase64: `data:${mimeType};base64,${generatedBase64}`,
        width: targetWidth,
        height: targetHeight,
        ratio
      });

    } catch (e) {
      logger.error("generateBannerSize.failed", { error: e.message, ratio });
      return res.status(500).json({
        error: "Failed to generate size variant",
        message: e.message,
        ratio
      });
    }
  }
);
