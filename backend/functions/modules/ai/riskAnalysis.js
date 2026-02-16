// backend/functions/modules/ai/riskAnalysis.js
// Risk Analysis Module - Generates risk heat map with severity and probability

const logger = require("firebase-functions/logger");
const { safeParseJson } = require("./helpers");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");

/**
 * Generate risk heat map for a company
 * @param {Object} params - { apiKey, company, industry, region, companyData, marketResearch }
 * @returns {Promise<Object>} Risk assessment with heat map data
 */
async function generateRiskHeatMap(params) {
    const { apiKey, company = 'the company', industry, region = 'Global', companyData = {}, marketResearch = '' } = params;

    logger.info("riskAnalysis.generate.start", { industry, region });

    const riskPrompt = `You are a risk assessment analyst. Conduct a comprehensive risk assessment for a company in the ${industry} industry (${region} region).

${marketResearch ? `MARKET RESEARCH CONTEXT:\n${marketResearch}\n\n` : ''}

COMPANY: ${company}
INDUSTRY: ${industry}
REGION: ${region}
COMPANY DATA: ${JSON.stringify(companyData, null, 2)}

RISK ASSESSMENT FRAMEWORK:
Evaluate risks across 5 dimensions:

1. FINANCIAL RISKS
   - Cash flow stability
   - Debt levels vs industry average
   - Revenue concentration
   - Funding runway
   - Currency exposure

2. OPERATIONAL RISKS
   - Supply chain dependencies
   - Key person dependencies
   - Technology infrastructure vulnerabilities
   - Process scalability issues
   - Quality control challenges

3. REGULATORY RISKS
   - Compliance status
   - Pending regulations
   - Geographic regulatory exposure
   - Industry-specific requirements
   - Data privacy/GDPR compliance

4. MARKET RISKS
   - Customer concentration
   - Market saturation
   - Competitive pressure
   - Economic sensitivity
   - Demand volatility

5. TECHNOLOGY RISKS
   - Tech stack obsolescence
   - Cybersecurity posture
   - Innovation pace vs competitors
   - Digital transformation gaps
   - AI/automation disruption

For each risk category, assess:
- **Severity**: Critical/High/Medium/Low (impact if it occurs)
- **Probability**: Very Likely/Likely/Possible/Unlikely (chance of occurring)
- **Trend Direction**: Increasing/Stable/Decreasing
- **Industry Comparison**: Above/At/Below average risk
- **Mitigation Status**: Mitigated/Partially Mitigated/Unmitigated

Use Google Search for industry-specific risk data and benchmarks.

OUTPUT: Return ONLY valid JSON with this exact structure:
{
  "riskMatrix": {
    "financial": {
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "trendDirection": "increasing|stable|decreasing",
      "industryComparison": "above|at|below average risk",
      "mitigationStatus": "mitigated|partially|unmitigated",
      "specificRisks": [
        {
          "risk": "string",
          "impact": "string",
          "mitigation": "string"
        }
      ]
    },
    "operational": {
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "trendDirection": "increasing|stable|decreasing",
      "industryComparison": "above|at|below average risk",
      "mitigationStatus": "mitigated|partially|unmitigated",
      "specificRisks": [...]
    },
    "regulatory": {
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "trendDirection": "increasing|stable|decreasing",
      "industryComparison": "above|at|below average risk",
      "mitigationStatus": "mitigated|partially|unmitigated",
      "specificRisks": [...]
    },
    "market": {
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "trendDirection": "increasing|stable|decreasing",
      "industryComparison": "above|at|below average risk",
      "mitigationStatus": "mitigated|partially|unmitigated",
      "specificRisks": [...]
    },
    "technology": {
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "trendDirection": "increasing|stable|decreasing",
      "industryComparison": "above|at|below average risk",
      "mitigationStatus": "mitigated|partially|unmitigated",
      "specificRisks": [...]
    }
  },
  "overallRiskScore": 0-100,
  "topRisks": [
    {
      "category": "financial|operational|regulatory|market|technology",
      "risk": "string",
      "severity": "critical|high|medium|low",
      "probability": "very_likely|likely|possible|unlikely",
      "urgency": "immediate|short-term|medium-term|long-term",
      "recommendation": "string"
    }
  ],
  "riskTrend": "improving|stable|deteriorating",
  "riskSummary": "string (2-3 sentences)",
  "sources": ["url1", "url2"]
}

CRITICAL: Output ONLY the JSON object. No markdown formatting.`;

    try {
        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: riskPrompt,
            tools: [{ googleSearch: {} }],
            temperature: 0.2,
            maxTokens: 6144
        });

        const parsed = safeParseJson(resultText);

        if (!parsed.ok) {
            logger.error("riskAnalysis.parse.failed", { error: parsed.error });
            throw new Error(`Failed to parse risk analysis: ${parsed.error}`);
        }

        const result = parsed.data;

        logger.info("riskAnalysis.generate.success", {
            industry,
            overallRiskScore: result.overallRiskScore,
            topRisksCount: result.topRisks?.length || 0
        });

        return result;

    } catch (error) {
        logger.error("riskAnalysis.generate.error", {
            industry,
            error: error.message
        });

        return {
            riskMatrix: {
                financial: { severity: "medium", probability: "possible", trendDirection: "stable", industryComparison: "at", mitigationStatus: "partially", specificRisks: [] },
                operational: { severity: "medium", probability: "possible", trendDirection: "stable", industryComparison: "at", mitigationStatus: "partially", specificRisks: [] },
                regulatory: { severity: "medium", probability: "possible", trendDirection: "stable", industryComparison: "at", mitigationStatus: "partially", specificRisks: [] },
                market: { severity: "medium", probability: "possible", trendDirection: "stable", industryComparison: "at", mitigationStatus: "partially", specificRisks: [] },
                technology: { severity: "medium", probability: "possible", trendDirection: "stable", industryComparison: "at", mitigationStatus: "partially", specificRisks: [] }
            },
            overallRiskScore: 50,
            topRisks: [],
            riskTrend: "stable",
            riskSummary: `Risk analysis unavailable: ${error.message}`,
            sources: [],
            error: error.message
        };
    }
}

module.exports = {
    generateRiskHeatMap
};
