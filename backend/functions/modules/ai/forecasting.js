// backend/functions/modules/ai/forecasting.js
// Trend Forecasting Module - Predicts market evolution over 12-24 months

const logger = require("firebase-functions/logger");
const { safeParseJson } = require("./helpers");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");

/**
 * Generate trend forecast for an industry
 * @param {Object} params - { apiKey, industry, region, marketResearch }
 * @returns {Promise<Object>} Trend forecast with predictions and confidence levels
 */
async function generateTrendForecast(params) {
    const { apiKey, industry, region = 'Global', marketResearch = '' } = params;

    logger.info("forecasting.generate.start", { industry, region });

    const forecastPrompt = `You are a market forecasting analyst. Generate a comprehensive trend forecast for the ${industry} industry (${region} region) for the next 12-24 months.

${marketResearch ? `MARKET RESEARCH CONTEXT:\n${marketResearch}\n\n` : ''}

INDUSTRY: ${industry}
REGION: ${region}
FORECAST PERIOD: 2025-2026

FORECAST REQUIREMENTS:

1. MARKET SIZE PROJECTIONS
   - 12-month market size estimate with growth rate
   - 24-month market size estimate with growth rate
   - Key assumptions driving growth/decline
   - Major drivers of change

2. TECHNOLOGY DISRUPTIONS
   - Emerging technologies likely to impact ${industry}
   - Adoption timeline estimates (Q1-Q4 2025, H1/H2 2026)
   - Potential market impact (transformative/significant/moderate/minor)
   - Companies leading innovation

3. REGULATORY CHANGES
   - Anticipated regulatory shifts
   - Compliance requirements on horizon
   - Geographic variations
   - Industry response strategies

4. CUSTOMER BEHAVIOR SHIFTS
   - Changing customer preferences
   - New buying patterns
   - Channel shifts (online/offline, platforms)
   - Demographic trends

5. COMPETITIVE DYNAMICS
   - Expected M&A activity
   - New market entrants
   - Consolidation trends
   - Pricing pressure forecasts

For each prediction, provide:
- **Confidence level**: High (>70%), Medium (40-70%), Low (<40%)
- **Timeframe**: Specific quarter or half (e.g., Q2 2025, H1 2026)
- **Impact magnitude**: Transformative/Significant/Moderate/Minor

Use Google Search to find REAL-TIME forecasts and analyst predictions.

OUTPUT: Return ONLY valid JSON with this exact structure:
{
  "marketSizeProjections": {
    "12months": {
      "value": "string with currency (e.g., $250B)",
      "growthRate": "percentage (e.g., +18.5%)",
      "confidence": "high|medium|low",
      "assumptions": ["assumption 1", "assumption 2"]
    },
    "24months": {
      "value": "string with currency",
      "growthRate": "percentage",
      "confidence": "high|medium|low",
      "assumptions": ["assumption 1", "assumption 2"]
    }
  },
  "technologyDisruptions": [
    {
      "technology": "string",
      "adoptionTimeline": "Q1 2025 - Q2 2026",
      "impact": "transformative|significant|moderate|minor",
      "confidence": "high|medium|low",
      "leadingCompanies": ["company 1", "company 2"],
      "description": "string"
    }
  ],
  "regulatoryChanges": [
    {
      "change": "string",
      "effectiveDate": "string (e.g., Q3 2025)",
      "regions": ["region 1", "region 2"],
      "impact": "string",
      "confidence": "high|medium|low"
    }
  ],
  "customerBehaviorShifts": [
    {
      "shift": "string",
      "timeframe": "string",
      "impact": "string",
      "confidence": "high|medium|low"
    }
  ],
  "competitiveDynamics": [
    {
      "trend": "string",
      "timeframe": "string",
      "impact": "string",
      "confidence": "high|medium|low"
    }
  ],
  "keyMilestones": [
    {
      "milestone": "string",
      "date": "YYYY-MM",
      "category": "technology|regulatory|market|competitive",
      "significance": "high|medium|low",
      "description": "string"
    }
  ],
  "forecastSummary": "string (2-3 sentences)",
  "sources": ["url1", "url2"]
}

CRITICAL: Output ONLY the JSON object. No markdown formatting.`;

    try {
        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: forecastPrompt,
            tools: [{ googleSearch: {} }],
            temperature: 0.4,
            maxTokens: 6144
        });

        const parsed = safeParseJson(resultText);

        if (!parsed.ok) {
            logger.error("forecasting.parse.failed", { error: parsed.error });
            throw new Error(`Failed to parse forecast: ${parsed.error}`);
        }

        const result = parsed.data;

        logger.info("forecasting.generate.success", {
            industry,
            milestonesCount: result.keyMilestones?.length || 0,
            disruptionsCount: result.technologyDisruptions?.length || 0
        });

        return result;

    } catch (error) {
        logger.error("forecasting.generate.error", {
            industry,
            error: error.message
        });

        return {
            marketSizeProjections: {
                "12months": { value: "N/A", growthRate: "N/A", confidence: "low", assumptions: [] },
                "24months": { value: "N/A", growthRate: "N/A", confidence: "low", assumptions: [] }
            },
            technologyDisruptions: [],
            regulatoryChanges: [],
            customerBehaviorShifts: [],
            competitiveDynamics: [],
            keyMilestones: [],
            forecastSummary: `Forecast unavailable: ${error.message}`,
            sources: [],
            error: error.message
        };
    }
}

module.exports = {
    generateTrendForecast
};
