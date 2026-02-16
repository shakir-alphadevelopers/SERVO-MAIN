// backend/functions/modules/ai/competitors.js
// Competitor Intelligence Module - Identifies and analyzes competitors

const logger = require("firebase-functions/logger");
const { safeParseJson } = require("./helpers");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");

/**
 * Analyze competitors for a given company/industry
 * @param {Object} params - { apiKey, company, industry, region, marketResearch }
 * @returns {Promise<Object>} Competitor analysis with gaps and opportunities
 */
async function analyzeCompetitors(params) {
    const { apiKey, company = 'the company', industry, region = 'Global', marketResearch = '' } = params;

    logger.info("competitors.analyze.start", { industry, region });

    const competitorPrompt = `You are a competitive intelligence analyst. Identify and analyze the top 3-5 direct competitors for a company in the ${industry} industry (${region} region).

${marketResearch ? `MARKET RESEARCH CONTEXT:\n${marketResearch}\n\n` : ''}

COMPANY: ${company}
INDUSTRY: ${industry}
REGION: ${region}

ANALYSIS REQUIREMENTS:

For each competitor, search and provide:
1. Company name and estimated market share
2. Recent funding rounds or revenue news (last 12 months)
3. Key differentiators and unique value propositions
4. Strategic moves and partnerships (last 6 months)
5. Strengths compared to ${company}
6. Weaknesses compared to ${company}
7. Technology stack and innovation focus (if available)
8. Threat level assessment (high/medium/low)

Also identify:
- **Competitive Gaps**: Areas where ALL competitors are weak (opportunities for ${company})
- **Opportunity Areas**: Underserved market segments
- **Emerging Threats**: New entrants or disruptors to watch

Use Google Search to find REAL-TIME data. Cite sources when possible.

OUTPUT: Return ONLY valid JSON with this exact structure:
{
  "competitors": [
    {
      "name": "string",
      "marketShare": "percentage or estimate",
      "recentNews": ["news item 1", "news item 2"],
      "keyDifferentiators": ["diff 1", "diff 2"],
      "strategicMoves": ["move 1", "move 2"],
      "strengths": ["strength 1", "strength 2"],
      "weaknesses": ["weakness 1", "weakness 2"],
      "fundingStatus": "string (e.g., Series B, $50M)",
      "threatLevel": "high|medium|low",
      "techStack": "string (if available)"
    }
  ],
  "competitiveGaps": [
    {
      "area": "string",
      "description": "string",
      "opportunity": "string (how ${company} can capitalize)"
    }
  ],
  "opportunityAreas": [
    {
      "segment": "string",
      "marketSize": "string (estimate)",
      "competitionLevel": "low|medium|high",
      "entryBarriers": "string",
      "recommendation": "string"
    }
  ],
  "emergingThreats": [
    {
      "threat": "string (company or trend)",
      "severity": "high|medium|low",
      "timeframe": "string (e.g., 6-12 months)",
      "mitigation": "string"
    }
  ],
  "competitiveSummary": "string (2-3 sentences overview)",
  "sources": ["url1", "url2"]
}

CRITICAL: Output ONLY the JSON object. No markdown formatting.`;

    try {
        // Use Search-enabled model
        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: competitorPrompt,
            tools: [{ googleSearch: {} }],
            temperature: 0.3,
            maxTokens: 6144
        });

        // Parse JSON
        const parsed = safeParseJson(resultText);

        if (!parsed.ok) {
            logger.error("competitors.parse.failed", { error: parsed.error });
            throw new Error(`Failed to parse competitor analysis: ${parsed.error}`);
        }

        const result = parsed.data;

        // Validate structure
        if (!result.competitors || !Array.isArray(result.competitors)) {
            logger.warn("competitors.invalid.structure", { result });
            return {
                competitors: [],
                competitiveGaps: [],
                opportunityAreas: [],
                emergingThreats: [],
                competitiveSummary: "Competitor analysis unavailable",
                sources: []
            };
        }

        logger.info("competitors.analyze.success", {
            industry,
            competitorCount: result.competitors.length,
            gapsFound: result.competitiveGaps?.length || 0,
            opportunitiesFound: result.opportunityAreas?.length || 0
        });

        return result;

    } catch (error) {
        logger.error("competitors.analyze.error", {
            industry,
            error: error.message
        });

        // Return empty structure on error
        return {
            competitors: [],
            competitiveGaps: [],
            opportunityAreas: [],
            emergingThreats: [],
            competitiveSummary: `Competitor analysis failed: ${error.message}`,
            sources: [],
            error: error.message
        };
    }
}

module.exports = {
    analyzeCompetitors
};
