// backend/functions/modules/ai/recommendations.js
// Smart Recommendations Engine - Generates prioritized action items with impact/effort analysis

const logger = require("firebase-functions/logger");
const { safeParseJson } = require("./helpers");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");

/**
 * Generate smart recommendations
 * @param {Object} params - { apiKey, company, industry, companyData, marketResearch, competitorAnalysis, riskAssessment }
 * @returns {Promise<Object>} Recommendations with impact/effort matrix
 */
async function generateSmartRecommendations(params) {
    const {
        apiKey,
        company = 'the company',
        industry,
        companyData = {},
        marketResearch = '',
        competitorAnalysis = {},
        riskAssessment = {}
    } = params;

    logger.info("recommendations.generate.start", { industry });

    const recommendationsPrompt = `You are a strategic business consultant. Generate strategic recommendations for ${company} in the ${industry} industry based on comprehensive analysis.

INPUTS:
Company Data: ${JSON.stringify(companyData, null, 2)}
Market Research: ${marketResearch}
Competitor Analysis: ${JSON.stringify(competitorAnalysis, null, 2)}
Risk Assessment: ${JSON.stringify(riskAssessment, null, 2)}

RECOMMENDATION FRAMEWORK:
Generate 8-12 actionable recommendations across categories:
- **Growth**: Market expansion, new products, customer acquisition
- **Efficiency**: Cost optimization, automation, process improvement
- **Innovation**: R&D, technology adoption, product development
- **Risk Mitigation**: Compliance, diversification, contingency planning
- **Competitive**: Differentiation, positioning, competitive response

For each recommendation, evaluate:

1. IMPACT (Revenue/Cost/Risk/Market Position)
   - High: >20% improvement in key metric
   - Medium: 10-20% improvement
   - Low: 5-10% improvement

2. EFFORT (Time/Resources/Complexity)
   - High: >12 months, significant resources, high complexity
   - Medium: 6-12 months, moderate resources
   - Low: <6 months, minimal resources

3. TIMEFRAME
   - Immediate: 0-3 months
   - Short-term: 3-6 months
   - Medium-term: 6-12 months
   - Long-term: 12+ months

4. PREREQUISITES
   - Required capabilities
   - Dependencies
   - Budget requirements
   - Team size needed

5. COMPETITIVE CONTEXT
   - How many competitors already doing this?
   - First-mover advantage potential
   - Competitive response likelihood

Use Google Search to validate recommendations against industry best practices.

OUTPUT: Return ONLY valid JSON with this exact structure:
{
  "recommendations": [
    {
      "id": "string (e.g., rec_001)",
      "title": "string",
      "category": "growth|efficiency|innovation|risk|competitive",
      "description": "string (2-3 sentences)",
      "impact": "high|medium|low",
      "impactDetails": {
        "revenue": "string (e.g., +25% revenue)",
        "cost": "string (e.g., -15% operational costs)",
        "risk": "string (e.g., reduces regulatory risk by 40%)",
        "marketPosition": "string"
      },
      "effort": "high|medium|low",
      "effortDetails": {
        "timeframe": "immediate|short-term|medium-term|long-term",
        "budget": "string (e.g., $50K-100K)",
        "teamSize": "string (e.g., 2-3 people)",
        "complexity": "high|medium|low"
      },
      "prerequisites": ["prerequisite 1", "prerequisite 2"],
      "competitorStatus": "string (e.g., 2 of 5 competitors already there)",
      "estimatedROI": "string (e.g., 3x in 12 months)",
      "successMetrics": ["metric 1", "metric 2"],
      "risks": ["risk 1", "risk 2"],
      "priority": "critical|high|medium|low"
    }
  ],
  "quickWins": [
    {
      "recommendation": "string",
      "impact": "string",
      "effort": "low",
      "timeframe": "immediate",
      "expectedResult": "string"
    }
  ],
  "strategicBets": [
    {
      "recommendation": "string",
      "impact": "high",
      "effort": "high",
      "transformativePotential": "string",
      "timeframe": "long-term"
    }
  ],
  "recommendationsSummary": "string (2-3 sentences)",
  "sources": ["url1", "url2"]
}

CRITICAL: Output ONLY the JSON object. No markdown formatting.`;

    try {
        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: recommendationsPrompt,
            tools: [{ googleSearch: {} }],
            temperature: 0.5,
            maxTokens: 8192
        });

        const parsed = safeParseJson(resultText);

        if (!parsed.ok) {
            logger.error("recommendations.parse.failed", { error: parsed.error });
            throw new Error(`Failed to parse recommendations: ${parsed.error}`);
        }

        const result = parsed.data;

        logger.info("recommendations.generate.success", {
            industry,
            recommendationsCount: result.recommendations?.length || 0,
            quickWinsCount: result.quickWins?.length || 0,
            strategicBetsCount: result.strategicBets?.length || 0
        });

        return result;

    } catch (error) {
        logger.error("recommendations.generate.error", {
            industry,
            error: error.message
        });

        return {
            recommendations: [],
            quickWins: [],
            strategicBets: [],
            recommendationsSummary: `Recommendations unavailable: ${error.message}`,
            sources: [],
            error: error.message
        };
    }
}

module.exports = {
    generateSmartRecommendations
};
