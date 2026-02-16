// backend/functions/modules/ai/multiDimension.js
// Multi-dimensional analysis functions

const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const crypto = require("crypto");

const analysis = require("../../analysis");
const { selectTopInsights, generateDataSufficiencyInsight } = require("../../insightSelection");
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { verifyAuth, verifyWorkspaceAccess, handleAuthError } = require("../shared/authMiddleware");
const { generateMultiDimensionCacheKey, getCachedResult, setCachedResult } = require("../shared/cacheService");
const { geminiApiKey, safeParseJson } = require("./helpers");
const { callGeminiTextAnalysisWithFallback, conductMarketResearch } = require("./gemini");
const { buildAnalysisContext } = require("./context");
const { getCachedMarketResearch, setCachedMarketResearch } = require("./marketCache");

/**
 * Extract industry from CSV data (heuristic)
 * @param {string} csvText - Raw CSV text
 * @returns {string} Detected industry or 'Digital Marketing'
 */
function detectIndustryFromCsv(csvText) {
    // Simple heuristic: look for common industry keywords in CSV
    const text = csvText.toLowerCase();

    if (text.includes('saas') || text.includes('software')) return 'SaaS';
    if (text.includes('ecommerce') || text.includes('e-commerce') || text.includes('shop')) return 'E-commerce';
    if (text.includes('finance') || text.includes('bank')) return 'Finance';
    if (text.includes('health') || text.includes('medical')) return 'Healthcare';
    if (text.includes('education') || text.includes('course')) return 'Education';
    if (text.includes('real estate') || text.includes('property')) return 'Real Estate';
    if (text.includes('travel') || text.includes('hotel')) return 'Travel & Hospitality';

    // Default to Digital Marketing (most common for ad data)
    return 'Digital Marketing';
}

/**
 * Extract key metrics directly from CSV data
 * This ensures metrics are always populated even if AI doesn't return them
 * @param {string} csvText - Raw CSV text
 * @returns {Object} Key metrics object
 */
/**
 * Extract comprehensive metrics from CSV data
 * Supports standard Meta Ads reporting columns (Jan 2026)
 */
function extractKeyMetricsFromCsv(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) return {};

    // 1. Parse Headers
    const parseCsvLine = (line) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') inQuotes = !inQuotes;
            else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
            else current += char;
        }
        result.push(current.trim());
        return result;
    };
    const headerLine = lines[0];
    const headers = parseCsvLine(headerLine).map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());

    // 2. Comprehensive Column Mapping (Meta Ads 2026)
    const columnMappings = {
        // CORE PERFORMANCE
        spend: ['amount spent (eur)', 'amount spent', 'spend', 'cost', 'total spend'],
        impressions: ['impressions', 'impr.', 'views'],
        clicks: ['clicks (all)', 'clicks', 'link clicks', 'outbound clicks', 'clicks (all)'],
        reach: ['reach', 'unique impressions'],
        frequency: ['frequency'],

        // RATES (For calculation/verification)
        ctr: ['ctr (all)', 'ctr', 'ctr (link click-through rate)'],
        cpc: ['cpc (all) (eur)', 'cpc (all)', 'cpc'],
        cpm: ['cpm (cost per 1,000 impressions) (eur)', 'cpm', 'cost per 1,000 impressions'],
        cpa: ['cost per results', 'cost per result', 'cpa', 'cost per action'],
        roas: ['purchase roas (return on ad spend)', 'purchase roas', 'roas', 'return on ad spend', 'results roas'],

        // CONVERSIONS (MAIN)
        conversions: ['results', 'result indicator', 'conversions', 'total conversions'],
        leads: ['leads', 'meta leads', 'website leads', 'offline leads'],
        purchases: ['purchases', 'meta purchases', 'website purchases', 'offline purchases', 'in-app purchases'],

        // CONVERSION VALUES
        revenue: ['purchases conversion value', 'conversion value', 'total conversion value', 'results value'],
        leadsValue: ['leads conversion value', 'website leads conversion value', 'meta leads conversion value'],

        // FUNNEL
        addToCart: ['adds to cart', 'meta add to cart', 'website adds to cart'],
        initiateCheckout: ['checkouts initiated', 'website checkouts initiated', 'checkouts initiated'],
        contentViews: ['content views', 'website content views'],
        landingPageViews: ['landing page views', 'website landing page views'],

        // VIDEO
        videoPlays: ['video plays', '3-second video plays', 'video plays at 25%', 'thruplays'],
        videoThruPlays: ['thruplays'],
        video25: ['video plays at 25%'],
        video50: ['video plays at 50%'],
        video100: ['video plays at 100%'],

        // ENGAGEMENT
        postEngagement: ['post engagement', 'post reactions', 'post comments', 'post shares'],
        linkClicks: ['link clicks', 'unique link clicks'],
    };

    // Helper to find index (Priority: Exact Match -> Starts With -> Contains)
    const findColumnIndex = (aliases) => {
        for (const alias of aliases) {
            const idx = headers.findIndex(h => h === alias);
            if (idx !== -1) return idx;
        }
        for (const alias of aliases) {
            // "starts with" handles "Purchase ROAS (return on ad spend)" matching "purchase roas"
            const idx = headers.findIndex(h => h.startsWith(alias));
            if (idx !== -1) return idx;
        }
        return -1;
    };

    // 3. Map Mappings to Indices
    const indices = {};
    for (const [key, aliases] of Object.entries(columnMappings)) {
        indices[key] = findColumnIndex(aliases);
    }

    // 4. Value Parsing Helper
    const parseNum = (val) => {
        if (!val) return 0;
        const clean = String(val).replace(/^"|"$/g, '').replace(/[€$£%]/g, '').trim();
        // Handle EU format (1.234,56) - look for comma near end
        if (/,\d{1,2}$/.test(clean) && clean.includes('.')) {
            return parseFloat(clean.replace(/\./g, '').replace(',', '.')) || 0;
        }
        // Handle standard format or simple comma decimal
        return parseFloat(clean.replace(/,/g, '')) || 0;
    };

    // 5. Aggregate Data
    const totals = {
        spend: 0, impressions: 0, clicks: 0, reach: 0,
        conversions: 0, leads: 0, purchases: 0,
        revenue: 0, leadsValue: 0,
        addToCart: 0, initiateCheckout: 0,
        videoPlays: 0, videoThruPlays: 0,
        linkClicks: 0
    };

    let rowCount = 0;

    for (let i = 1; i < lines.length; i++) {
        const row = parseCsvLine(lines[i]);
        if (row.length < 2) continue;

        // Skip summary rows
        const firstCell = (row[0] || '').toLowerCase();
        if (firstCell.includes('total') || firstCell.includes('summary') || firstCell.includes('result')) continue;

        // Sum up absolute values
        if (indices.spend !== -1) totals.spend += parseNum(row[indices.spend]);
        if (indices.impressions !== -1) totals.impressions += parseNum(row[indices.impressions]);
        if (indices.clicks !== -1) totals.clicks += parseNum(row[indices.clicks]);
        if (indices.conversions !== -1) totals.conversions += parseNum(row[indices.conversions]);
        if (indices.leads !== -1) totals.leads += parseNum(row[indices.leads]);
        if (indices.purchases !== -1) totals.purchases += parseNum(row[indices.purchases]);
        if (indices.revenue !== -1) totals.revenue += parseNum(row[indices.revenue]);
        if (indices.linkClicks !== -1) totals.linkClicks += parseNum(row[indices.linkClicks]);

        rowCount++;
    }

    // 6. Calculate Derived Metrics (Weighted Averages)
    // If conversion column missing, try to infer from leads + purchases
    if (totals.conversions === 0 && (totals.leads > 0 || totals.purchases > 0)) {
        totals.conversions = totals.leads + totals.purchases;
    }

    // Core Rates
    const ctr = totals.impressions > 0 ? (totals.clicks / totals.impressions) * 100 : 0;
    const cpm = totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : 0;
    const cpc = totals.clicks > 0 ? totals.spend / totals.clicks : 0;
    const cpa = totals.conversions > 0 ? totals.spend / totals.conversions : 0;
    const roas = totals.spend > 0 ? totals.revenue / totals.spend : 0;

    // Funnel Rates
    const thumbStopRate = totals.impressions > 0 ? (parseNum(totals.videoPlays) / totals.impressions) * 100 : 0; // Approx

    logger.info(`[extractKeyMetricsFromCsv] Processed ${rowCount} rows. Spend: ${totals.spend}, Rev: ${totals.revenue}`);

    return {
        // Absolute
        spend: Math.round(totals.spend * 100) / 100,
        revenue: Math.round(totals.revenue * 100) / 100,
        impressions: Math.round(totals.impressions),
        clicks: Math.round(totals.clicks),
        conversions: Math.round(totals.conversions),
        leads: Math.round(totals.leads),
        purchases: Math.round(totals.purchases),
        linkClicks: Math.round(totals.linkClicks),

        // Aliases for compatibility
        totalSpend: Math.round(totals.spend * 100) / 100,
        totalRevenue: Math.round(totals.revenue * 100) / 100,
        totalConversions: Math.round(totals.conversions),
        totalClicks: Math.round(totals.clicks),
        totalImpressions: Math.round(totals.impressions),

        // Calculated Rates
        ctr: Math.round(ctr * 100) / 100,
        cpm: Math.round(cpm * 100) / 100,
        cpc: Math.round(cpc * 100) / 100,
        cpa: Math.round(cpa * 100) / 100,
        roas: Math.round(roas * 100) / 100,

        // Aliases for compatibility
        avgCtr: Math.round(ctr * 100) / 100,
        avgCpc: Math.round(cpc * 100) / 100,
        avgRoas: Math.round(roas * 100) / 100
    };
};


/**
 * Extract trend data programmatically from CSV
 * @param {string} csvText - Raw CSV text
 * @returns {Array} Trend data array sorted by date
 */
function extractTrendDataFromCsv(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) return [];

    // 1. Parsing Helper (Same as extractKeyMetrics)
    // TODO: Refactor into shared parsing helper if reused once more
    const parseCsvLine = (line) => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') inQuotes = !inQuotes;
            else if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
            else current += char;
        }
        result.push(current.trim());
        return result;
    };

    const headerLine = lines[0];
    const headers = parseCsvLine(headerLine).map(h => h.replace(/^"|"$/g, '').trim().toLowerCase());

    // 2. Identify Date Column
    const dateAliases = ['date start', 'reporting starts', 'day', 'date', 'time', 'period'];
    let dateIndex = -1;

    for (const alias of dateAliases) {
        const idx = headers.findIndex(h => h === alias || h.startsWith(alias));
        if (idx !== -1) {
            dateIndex = idx;
            break;
        }
    }

    // Fallback: Check for 'date stop' if start not found, though start is preferred
    if (dateIndex === -1) {
        const idx = headers.findIndex(h => h === 'date stop' || h.startsWith('reporting ends'));
        if (idx !== -1) dateIndex = idx;
    }

    if (dateIndex === -1) {
        logger.info("[extractTrendDataFromCsv] No date column found");
        return [];
    }

    // 3. Identify Metric Columns (Reuse mappings from extractKeyMetrics logic)
    // We map common headers to our internal keys
    const metricMap = {
        spend: ['amount spent (eur)', 'amount spent', 'spend', 'cost'],
        conversions: ['results', 'conversions'],
        clicks: ['clicks (all)', 'clicks'],
        impressions: ['impressions'],
        revenue: ['purchases conversion value', 'conversion value', 'total conversion value', 'return on ad spend'] // ROAS is different but revenue is value
    };

    const indices = {};
    for (const [key, aliases] of Object.entries(metricMap)) {
        indices[key] = -1;
        for (const alias of aliases) {
            const idx = headers.findIndex(h => h === alias || h.startsWith(alias));
            if (idx !== -1) {
                indices[key] = idx;
                break;
            }
        }
    }

    // 4. Aggregate by Date
    const dailyData = {};

    const parseNum = (val) => {
        if (!val) return 0;
        const clean = String(val).replace(/^"|"$/g, '').replace(/[€$£%]/g, '').trim();
        if (/,\d{1,2}$/.test(clean) && clean.includes('.')) {
            return parseFloat(clean.replace(/\./g, '').replace(',', '.')) || 0;
        }
        return parseFloat(clean.replace(/,/g, '')) || 0;
    };

    for (let i = 1; i < lines.length; i++) {
        const row = parseCsvLine(lines[i]);
        if (row.length <= dateIndex) continue;

        const dateRaw = row[dateIndex].replace(/^"|"$/g, '').trim();
        // Skip summary rows or invalid dates
        if (!dateRaw || dateRaw.toLowerCase().includes('total')) continue;

        // Simple date normalization: Try to keep YYYY-MM-DD
        // If "2026-01-19", keep it. If "Jan 19, 2026", usually pass as is or normalize.
        // For chart sorting, ISO format is best.
        let dateKey = dateRaw;
        // Basic ISO regex check
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
            try {
                const d = new Date(dateKey);
                if (!isNaN(d.getTime())) {
                    dateKey = d.toISOString().split('T')[0];
                }
            } catch (e) {
                // Keep original if parsing fails
            }
        }

        if (!dailyData[dateKey]) {
            dailyData[dateKey] = { spend: 0, conversions: 0, clicks: 0, impressions: 0, revenue: 0 };
        }

        if (indices.spend !== -1) dailyData[dateKey].spend += parseNum(row[indices.spend]);
        if (indices.conversions !== -1) dailyData[dateKey].conversions += parseNum(row[indices.conversions]);
        if (indices.clicks !== -1) dailyData[dateKey].clicks += parseNum(row[indices.clicks]);
        if (indices.impressions !== -1) dailyData[dateKey].impressions += parseNum(row[indices.impressions]);

        // Approximate revenue if column found, else 0
        if (indices.revenue !== -1) dailyData[dateKey].revenue += parseNum(row[indices.revenue]);
    }

    // 5. Convert to Array and Sort
    const sortedDates = Object.keys(dailyData).sort();

    // Transform to Recharts-friendly format if needed, or keeping simple array
    // The frontend likely expects an array of objects
    const trendData = sortedDates.map(date => ({
        period: date,
        spend: parseFloat(dailyData[date].spend.toFixed(2)),
        conversions: Math.round(dailyData[date].conversions),
        clicks: Math.round(dailyData[date].clicks),
        impressions: Math.round(dailyData[date].impressions),
        revenue: parseFloat(dailyData[date].revenue.toFixed(2)),
        // Calculate basic rates for convenience
        cpa: dailyData[date].conversions > 0 ? parseFloat((dailyData[date].spend / dailyData[date].conversions).toFixed(2)) : 0,
        roas: dailyData[date].spend > 0 ? parseFloat((dailyData[date].revenue / dailyData[date].spend).toFixed(2)) : 0,
        ctr: dailyData[date].impressions > 0 ? parseFloat(((dailyData[date].clicks / dailyData[date].impressions) * 100).toFixed(2)) : 0
    }));

    logger.info(`[extractTrendDataFromCsv] Extracted ${trendData.length} data points.`);
    return trendData;
}

/**
 * Analyze a single dimension WITH market research context (Two-Step Process)
 * Step 1: Conduct market research with Search
 * Step 2: Generate deep insights using market context
 * @param {Object} params - Analysis parameters
 * @returns {Promise<Object>} Dimension summary with market-contextualized insights
 */
async function analyzeSingleDimensionWithMarketContext(params) {
    const { apiKey, csvText, dimensionType, maxRows = 2000, language = "ENG", industry, region = 'Global' } = params;

    if (!csvText || typeof csvText !== "string") {
        throw new Error("Invalid csvText for dimension analysis");
    }

    // Detect industry if not provided
    const detectedIndustry = industry || detectIndustryFromCsv(csvText);

    logger.info("analyzeSingleDimensionWithMarketContext.start", {
        dimensionType,
        industry: detectedIndustry,
        region
    });

    // STEP 1: Market Research (with caching)
    let marketResearch = getCachedMarketResearch(detectedIndustry, region);

    if (!marketResearch) {
        logger.info("analyzeSingleDimensionWithMarketContext.marketResearch.start", {
            industry: detectedIndustry,
            region
        });

        try {
            marketResearch = await conductMarketResearch({
                apiKey,
                industry: detectedIndustry,
                region,
                company: 'the analyzed company'
            });

            // Cache for 24 hours
            setCachedMarketResearch(detectedIndustry, region, marketResearch);

            logger.info("analyzeSingleDimensionWithMarketContext.marketResearch.success", {
                industry: detectedIndustry,
                researchLength: marketResearch.length
            });
        } catch (e) {
            logger.warn("analyzeSingleDimensionWithMarketContext.marketResearch.failed", {
                error: e.message,
                industry: detectedIndustry
            });
            // Continue without market research if it fails
            marketResearch = `Market research unavailable for ${detectedIndustry}. Proceeding with data-only analysis.`;
        }
    } else {
        logger.info("analyzeSingleDimensionWithMarketContext.marketResearch.cached", {
            industry: detectedIndustry
        });
    }

    // Truncate CSV if needed
    const lines = csvText.split(/\r?\n/);
    const totalRows = lines.length;
    const usedRows = Math.min(totalRows, maxRows);
    const truncatedCsv = lines.slice(0, usedRows).join("\n");

    // STEP 2: Deep Insights Analysis (with market context, NO Search)
    const deepInsightsPrompt = `You are a business intelligence analyst. Generate deep insights for this ${dimensionType} analysis.

MARKET RESEARCH CONTEXT:
${marketResearch}

CSV DATA (Top 50 rows):
${truncatedCsv}

ANALYSIS REQUIREMENTS:
Using the market research context above, analyze the CSV data.

1. **DEEP INSIGHTS (Aggressive Filtering)**:
   - Identify 5-7 key patterns.
   - **MANDATORY**: Compare specific metrics against the Industry Benchmarks in the context (e.g. "CPA is €12 vs Industry €15").
   - Populate 'benchmarkComparison' field.

2. **PERFORMANCE TRENDS**:
   - Extract daily/weekly performance data if available in CSV.
   - Return as 'trendData'.

Return ONLY valid JSON (no markdown):
{
  "deepInsights": [
    {
      "id": "string",
      "title": "string",
      "group": "DRIVER|RISK|OPPORTUNITY",
      "insightType": "DRIVER|RISK|OPPORTUNITY",
      "observation": "string",
      "conclusion": "string",
      "justification": "string",
      "recommendation": "string",
      "projectedImpact": "string",
      "impactValue": number,
      "impactMetric": "string",
      "confidence": "HIGH|MEDIUM|LOW",
      "benchmarkComparison": "string (e.g. '20% better than avg')",
      "vsIndustry": "above|at|below average"
    }
  ],
  "trendData": [
    { "period": "2024-01-01", "value": 100, "metric": "Spend" },
    { "period": "2024-01-02", "value": 120, "metric": "Spend" }
  ],
  "keyMetrics": {
    "spend": number,
    "conversions": number,
    "clicks": number,
    "impressions": number,
    "ctr": number,
    "cpc": number,
    "roas": number
  },
  "insights": ["insight 1", "insight 2"],
  "trends": ["trend 1", "trend 2"]
}

CRITICAL: Output ONLY the JSON object.`;

    logger.info("analyzeSingleDimensionWithMarketContext.deepAnalysis.start", {
        dimensionType,
        promptLength: deepInsightsPrompt.length
    });

    try {
        // Call Gemini WITHOUT Search (to ensure JSON stability)
        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: deepInsightsPrompt,
            temperature: 0.2,
            maxTokens: 6144
        });

        // Parse result
        let parsed = safeParseJson(resultText);
        if (!parsed.ok) {
            throw new Error(`Failed to parse deep insights: ${parsed.error}`);
        }

        const result = parsed.data;

        // Extract key metrics directly from CSV data (more reliable than AI extraction)
        const csvMetrics = extractKeyMetricsFromCsv(csvText);

        // Merge AI-returned keyMetrics with CSV-extracted metrics (CSV takes precedence)
        const keyMetrics = {
            ...result.keyMetrics,
            ...csvMetrics
        };

        logger.info("analyzeSingleDimensionWithMarketContext.success", {
            dimensionType,
            deepInsightsCount: result.deepInsights?.length || 0
        });

        // Return standardized dimension summary with market context
        return {
            dimensionType: dimensionType || "unknown",
            totalRows,
            usedRows,
            topPerformers: result.topPerformers || [],
            bottomPerformers: result.bottomPerformers || [],
            keyMetrics: keyMetrics,
            insights: result.insights || [],
            trends: result.trends || [],
            trendData: extractTrendDataFromCsv(csvText).length > 0 ? extractTrendDataFromCsv(csvText) : (result.trendData || []), // Prefer CSV extraction
            deepInsights: result.deepInsights || [],
            marketContext: {
                industry: detectedIndustry,
                region,
                researchAvailable: marketResearch.length > 100
            }
        };

    } catch (e) {
        logger.error("analyzeSingleDimensionWithMarketContext.deepAnalysis.failed", {
            error: e.message,
            dimensionType
        });

        // Fallback to standard analysis without market context
        logger.info("analyzeSingleDimensionWithMarketContext.fallback", {
            dimensionType
        });

        return await analyzeSingleDimension({
            apiKey,
            csvText,
            dimensionType,
            maxRows,
            language
        });
    }
}

/**
 * Analyze a single dimension (CSV data)
 * @param {Object} params - Analysis parameters
 * @returns {Promise<Object>} Dimension summary
 */
async function analyzeSingleDimension(params) {
    const { apiKey, csvText, dimensionType, maxRows = 2000, language = "ENG" } = params;

    if (!csvText || typeof csvText !== "string") {
        throw new Error("Invalid csvText for dimension analysis");
    }

    // Truncate CSV if needed
    const lines = csvText.split(/\r?\n/);
    const totalRows = lines.length;
    const usedRows = Math.min(totalRows, maxRows);
    const truncatedCsv = lines.slice(0, usedRows).join("\n");

    // Build analysis context
    const analysisContext = buildAnalysisContext({
        requestId: crypto.randomUUID(),
        source: "csv",
        step: "dimension_analysis",
        targetLanguage: language === "LV" ? "lv" : "en",
        csvMeta: { totalRows, usedRows },
        csvData: truncatedCsv,
        dimensionType
    });

    // Get system prompt
    const { text: prompt } = analysis.getSystemPrompt({
        type: "csv",
        extraContext: JSON.stringify(analysisContext, null, 2),
        requestId: analysisContext.requestId
    });

    // Log prompt size for debugging
    logger.info("[analyzeSingleDimension] Calling Gemini", {
        promptLength: prompt.length,
        csvTextLength: csvText.length,
        truncatedCsvLength: truncatedCsv.length,
        dimensionType,
        totalRows,
        usedRows
    });

    // Call Gemini with fallback
    const resultText = await callGeminiTextAnalysisWithFallback({
        apiKey,
        prompt,
        temperature: 0.1,
        maxTokens: 4096  // Increased from 2048
    });

    // Parse result
    let parsed = safeParseJson(resultText);
    if (!parsed.ok) {
        throw new Error(`Failed to parse dimension analysis: ${parsed.error}`);
    }

    const result = parsed.data;

    // Extract key metrics directly from CSV data (more reliable than AI extraction)
    const csvMetrics = extractKeyMetricsFromCsv(csvText);

    // Merge AI-returned keyMetrics with CSV-extracted metrics (CSV takes precedence for actual values)
    const keyMetrics = {
        ...result.keyMetrics,
        ...csvMetrics
    };

    // Return standardized dimension summary
    return {
        dimensionType: dimensionType || "unknown",
        totalRows,
        usedRows,
        topPerformers: result.topPerformers || [],
        bottomPerformers: result.bottomPerformers || [],
        keyMetrics: keyMetrics,
        insights: result.insights || [],
        trends: result.trends || [],
        trendData: extractTrendDataFromCsv(csvText), // Add trend data to standard analysis too
        deepInsights: result.deepInsights || []
    };
}

/**
 * Find cross-dimensional patterns
 * @param {Object} params - Pattern analysis parameters
 * @returns {Promise<Object>} Cross-dimensional patterns
 */
async function findCrossDimensionalPatterns(params) {
    const { apiKey, dimensionSummaries, language = "ENG" } = params;

    if (!dimensionSummaries || dimensionSummaries.length === 0) {
        return {
            crossDimensionalInsights: [],
            patterns: [],
            correlations: []
        };
    }

    // Build prompt for cross-dimensional analysis
    const summariesText = dimensionSummaries
        .map((dim, i) => {
            return `
DIMENSION ${i + 1}: ${dim.dimensionType}
- Total Rows: ${dim.totalRows}
- Key Metrics: ${JSON.stringify(dim.keyMetrics)}
- Top Insights: ${dim.insights?.slice(0, 3).map(ins => ins.title || ins).join("; ") || "None"}
`;
        })
        .join("\n");

    const crossPrompt = `You are an expert data analyst. Analyze the following dimension summaries and identify cross-dimensional patterns, correlations, and insights.

${summariesText}

Return a JSON object with:
{
  "crossDimensionalInsights": [
    {
      "title": "Insight title",
      "description": "Detailed description",
      "insightType": "DRIVER|RISK|OPPORTUNITY",
      "confidence": "HIGH|MEDIUM|LOW",
      "impactValue": <number>,
      "projectedImpact": "Impact description",
      "affectedDimensions": ["dimension1", "dimension2"]
    }
  ],
  "patterns": ["Pattern 1", "Pattern 2"],
  "correlations": [
    {
      "dimension1": "name",
      "dimension2": "name",
      "correlation": "positive|negative|neutral",
      "strength": "strong|moderate|weak"
    }
  ]
}`;

    // Call Gemini
    const resultText = await callGeminiTextAnalysisWithFallback({
        apiKey,
        prompt: crossPrompt,
        temperature: 0.2,
        maxTokens: 2048
    });

    // Parse result
    let parsed = safeParseJson(resultText);
    if (!parsed.ok) {
        logger.warn("Failed to parse cross-dimensional patterns, returning empty", { error: parsed.error });
        return {
            crossDimensionalInsights: [],
            patterns: [],
            correlations: []
        };
    }

    return parsed.data;
}

/**
 * Multi-dimension analysis endpoint
 */
const geminiAnalyzeMultiDimension = onRequest(
    { secrets: [geminiApiKey], timeoutSeconds: 300, memory: "4GiB" },
    async (req, res) => {
        setCors(req, res);
        if (req.method === "OPTIONS") return res.status(204).send("");
        if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

        const requestId = req.headers["x-request-id"] || crypto.randomUUID();

        try {
            // ✅ SECURE: Verify token and extract UID from verified token
            const { uid } = await verifyAuth(req);

            const { workspaceId, dimensions, language } = req.body || {};

            if (!workspaceId) {
                return res.status(400).json({ error: "Missing workspaceId" });
            }

            // ✅ SECURE: Verify user is a member of this workspace
            await verifyWorkspaceAccess(uid, workspaceId);

            if (!dimensions || !Array.isArray(dimensions) || dimensions.length === 0) {
                return res.status(400).json({ error: "dimensions must be a non-empty array" });
            }

            // Consume one credit for the entire multi-dimension analysis
            try {
                await consumeCredit(uid, workspaceId);
            } catch (e) {
                return handleConsumptionError(e, res);
            }

            const apiKey = geminiApiKey.value();
            if (!apiKey) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });

            logger.info("multi-dimension.start", {
                requestId,
                dimensionCount: dimensions.length,
                language
            });

            // ✅ SCALABILITY: Check cache before expensive AI analysis
            const cacheKey = generateMultiDimensionCacheKey(dimensions, language, workspaceId);
            const cachedResult = await getCachedResult(cacheKey);
            const skipCache = req.body?.skipCache === true;

            if (cachedResult && !skipCache) {
                logger.info("multi-dimension.cache.hit", { requestId, cacheKey: cacheKey.slice(0, 16) });
                return res.status(200).json({
                    ...cachedResult,
                    _cached: true,
                    _cacheKey: cacheKey.slice(0, 16),
                });
            }

            logger.info("multi-dimension.cache.miss", { requestId });

            // PASS 1: Analyze each dimension in parallel
            logger.info("multi-dimension.pass1.start", { requestId, count: dimensions.length });

            const dimensionPromises = dimensions.map(async (dim, index) => {
                try {
                    const { csvText, dimensionType } = dim;

                    if (!csvText || typeof csvText !== "string") {
                        logger.warn(`Dimension ${index} has invalid csvText`, { requestId, dimensionType });
                        return null;
                    }

                    logger.info(`Analyzing dimension: ${dimensionType}`, { requestId, index });

                    // Use market-contextualized analysis for deep insights
                    const summary = await analyzeSingleDimensionWithMarketContext({
                        apiKey,
                        csvText,
                        dimensionType: dimensionType || `dimension_${index + 1}`,
                        maxRows: 2000,
                        language: language || "ENG",
                        industry: dim.industry, // Optional: can be passed from frontend
                        region: dim.region || 'Global'
                    });

                    logger.info(`Dimension ${dimensionType} analyzed`, {
                        requestId,
                        index,
                        usedRows: summary.usedRows,
                        totalRows: summary.totalRows,
                        marketContextAvailable: summary.marketContext?.researchAvailable || false
                    });

                    return summary;
                } catch (err) {
                    logger.error(`Dimension ${index} analysis failed`, {
                        requestId,
                        error: err.message,
                        dimensionType: dim.dimensionType
                    });

                    // ✅ CRITICAL FIX: Still extract metrics from CSV even if AI fails
                    // This ensures frontend gets accurate metrics regardless of AI status
                    let fallbackMetrics = {};
                    try {
                        const { csvText } = dim;
                        if (csvText && typeof csvText === "string") {
                            fallbackMetrics = extractKeyMetricsFromCsv(csvText);
                            logger.info(`[Fallback] Extracted CSV metrics despite AI failure`, {
                                requestId,
                                dimensionType: dim.dimensionType,
                                spend: fallbackMetrics.totalSpend,
                                clicks: fallbackMetrics.totalClicks
                            });
                        }
                    } catch (extractErr) {
                        logger.warn(`[Fallback] CSV extraction also failed`, {
                            error: extractErr.message
                        });
                    }

                    // Return partial result with CSV metrics instead of empty
                    return {
                        dimensionType: dim.dimensionType || `dimension_${index + 1}`,
                        error: err.message,
                        totalRows: 0,
                        usedRows: 0,
                        topPerformers: [],
                        bottomPerformers: [],
                        keyMetrics: fallbackMetrics, // Now has CSV-extracted metrics!
                        insights: [],
                        trends: []
                    };
                }
            });

            const dimensionSummaries = (await Promise.all(dimensionPromises)).filter(Boolean);

            logger.info("multi-dimension.pass1.complete", {
                requestId,
                successCount: dimensionSummaries.filter(d => !d.error).length,
                errorCount: dimensionSummaries.filter(d => d.error).length
            });

            // PASS 2: Find cross-dimensional patterns
            logger.info("multi-dimension.pass2.start", { requestId });

            const patterns = await findCrossDimensionalPatterns({
                apiKey,
                dimensionSummaries,
                language: language || "ENG"
            });

            logger.info("multi-dimension.pass2.complete", { requestId });

            // PASS 3: Pool all candidate insights and select top 9
            logger.info("multi-dimension.pass3.start", { requestId, step: "insight-selection" });

            // Pool candidates from dimension summaries and cross-dimensional patterns
            const candidateInsights = [];

            // Extract insights from dimension summaries
            dimensionSummaries.forEach(summary => {
                if (summary.deepInsights && Array.isArray(summary.deepInsights)) {
                    summary.deepInsights.forEach(insight => {
                        candidateInsights.push({
                            ...insight,
                            dimensionType: summary.dimensionType,
                            group: insight.insightType // Ensure group is set
                        });
                    });
                }
            });

            // Extract insights from cross-dimensional patterns
            if (patterns.crossDimensionalInsights && Array.isArray(patterns.crossDimensionalInsights)) {
                patterns.crossDimensionalInsights.forEach(insight => {
                    candidateInsights.push({
                        ...insight,
                        dimensionType: 'cross',
                        group: insight.insightType // Ensure group is set
                    });
                });
            }

            logger.info("multi-dimension.pass3.pooled", {
                requestId,
                totalCandidates: candidateInsights.length
            });

            // Calculate max dataset value for normalization
            const allImpactValues = candidateInsights
                .map(i => Math.abs(i.impactValue || 0))
                .filter(v => v > 0);
            const maxDatasetValue = allImpactValues.length > 0
                ? Math.max(...allImpactValues)
                : 100;

            // Select top 9 insights with diversity rules
            let selectedInsights = selectTopInsights(candidateInsights, {
                maxDatasetValue,
                logger
            });

            // If we have fewer than 9, fill with data sufficiency insights
            if (selectedInsights.length < 9) {
                logger.warn("multi-dimension.pass3.insufficient", {
                    requestId,
                    selected: selectedInsights.length,
                    needed: 9 - selectedInsights.length
                });

                const needed = 9 - selectedInsights.length;
                for (let i = 0; i < needed; i++) {
                    const types = ['SAMPLE_SIZE', 'MISSING_METRIC', 'TIME_WINDOW'];
                    const type = types[i % types.length];
                    const sufficiencyInsight = generateDataSufficiencyInsight(type, i + 1, {
                        sampleSize: 18,
                        missingMetrics: ['ROAS', 'Revenue'],
                        timeWindowDays: 3
                    });
                    selectedInsights.push(sufficiencyInsight);
                }
            }

            // Ensure exactly 9 insights
            selectedInsights = selectedInsights.slice(0, 9);

            logger.info("multi-dimension.pass3.complete", {
                requestId,
                finalCount: selectedInsights.length,
                drivers: selectedInsights.filter(i => i.insightType === 'DRIVER').length,
                risks: selectedInsights.filter(i => i.insightType === 'RISK').length,
                opportunities: selectedInsights.filter(i => i.insightType === 'OPPORTUNITY').length
            });

            // ✅ AGGREGATE: Pre-calculate totals for frontend reliability
            const aggregatedMetrics = {
                totalSpend: 0,
                totalRevenue: 0,
                totalConversions: 0,
                totalClicks: 0,
                totalImpressions: 0,

                // Computed specific metrics
                totalLeads: 0,
                totalPurchases: 0,
                totalLinkClicks: 0
            };

            let metricsCount = 0;
            dimensionSummaries.forEach(summary => {
                if (summary.keyMetrics) {
                    const m = summary.keyMetrics;
                    // Sum absolute numbers
                    aggregatedMetrics.totalSpend += m.totalSpend || m.spend || 0;
                    aggregatedMetrics.totalRevenue += m.totalRevenue || m.revenue || 0;
                    aggregatedMetrics.totalConversions += m.totalConversions || m.conversions || 0;
                    aggregatedMetrics.totalClicks += m.totalClicks || m.clicks || 0;
                    aggregatedMetrics.totalImpressions += m.totalImpressions || m.impressions || 0;

                    // Sum granular metrics if available
                    aggregatedMetrics.totalLeads += m.leads || 0;
                    aggregatedMetrics.totalPurchases += m.purchases || 0;
                    aggregatedMetrics.totalLinkClicks += m.linkClicks || 0;

                    metricsCount++;
                }
            });

            // Calculate WEIGHTED averages (Rates from global sums)
            // This avoids "averaging averages" error
            const globalCtr = aggregatedMetrics.totalImpressions > 0
                ? (aggregatedMetrics.totalClicks / aggregatedMetrics.totalImpressions) * 100
                : 0;

            const globalCpc = aggregatedMetrics.totalClicks > 0
                ? aggregatedMetrics.totalSpend / aggregatedMetrics.totalClicks
                : 0;

            const globalCpm = aggregatedMetrics.totalImpressions > 0
                ? (aggregatedMetrics.totalSpend / aggregatedMetrics.totalImpressions) * 1000
                : 0;

            const globalCpa = aggregatedMetrics.totalConversions > 0
                ? aggregatedMetrics.totalSpend / aggregatedMetrics.totalConversions
                : 0;

            const globalRoas = aggregatedMetrics.totalSpend > 0
                ? aggregatedMetrics.totalRevenue / aggregatedMetrics.totalSpend
                : 0;

            // Assign calculated rates to aggregated object
            aggregatedMetrics.avgCtr = Math.round(globalCtr * 100) / 100;
            aggregatedMetrics.avgCpc = Math.round(globalCpc * 100) / 100;
            aggregatedMetrics.avgCpm = Math.round(globalCpm * 100) / 100;
            aggregatedMetrics.avgCpa = Math.round(globalCpa * 100) / 100;
            aggregatedMetrics.avgRoas = Math.round(globalRoas * 100) / 100;

            // Aliases
            aggregatedMetrics.roas = aggregatedMetrics.avgRoas;
            aggregatedMetrics.ctr = aggregatedMetrics.avgCtr;
            aggregatedMetrics.cpc = aggregatedMetrics.avgCpc;
            aggregatedMetrics.cpm = aggregatedMetrics.avgCpm;
            aggregatedMetrics.cpa = aggregatedMetrics.avgCpa;

            // Round totals
            aggregatedMetrics.totalSpend = Math.round(aggregatedMetrics.totalSpend * 100) / 100;
            aggregatedMetrics.totalRevenue = Math.round(aggregatedMetrics.totalRevenue * 100) / 100;

            logger.info("multi-dimension.aggregatedMetrics", {
                requestId,
                metricsCount,
                totalSpend: aggregatedMetrics.totalSpend,
                totalConversions: aggregatedMetrics.totalConversions,
                avgRoas: aggregatedMetrics.avgRoas,
                avgCpa: aggregatedMetrics.avgCpa
            });

            // Return comprehensive results
            const result = {
                requestId,
                dimensionCount: dimensions.length,
                dimensionSummaries,
                patterns,
                deepInsights: selectedInsights, // NEW: Selected top 9 insights
                performanceAnalytics: dimensionSummaries.find(d => d.trendData?.length > 0)?.trendData || [], // Pass trend data
                aggregatedMetrics, // NEW: Pre-aggregated metrics for frontend
                metadata: {
                    totalDimensions: dimensions.length,
                    successfulDimensions: dimensionSummaries.filter(d => !d.error).length,
                    failedDimensions: dimensionSummaries.filter(d => d.error).length,
                    language: language || "ENG",
                    insightSelectionVersion: "v1",
                    totalCandidates: candidateInsights.length,
                    selectedInsights: selectedInsights.length
                }
            };

            logger.info("multi-dimension.complete", {
                requestId,
                dimensionCount: result.dimensionCount,
                success: true
            });

            // ✅ SCALABILITY: Store result in cache (fire-and-forget)
            setCachedResult(cacheKey, result, {
                analysisType: "multi-dimension",
                dimensionCount: dimensions.length,
                rowCount: dimensions.reduce((sum, d) => sum + (d.rowCount || 0), 0),
                language: language || "ENG",
                workspaceId,
            }).catch(e => logger.warn("cache.store.failed", { error: e.message }));

            return res.status(200).json(result);

        } catch (e) {
            // Handle authentication/authorization errors separately
            if (e.statusCode === 401 || e.statusCode === 403) {
                return handleAuthError(e, res);
            }

            logger.error("geminiAnalyzeMultiDimension error", {
                requestId,
                error: e.message || String(e),
                stack: e.stack
            });
            return res.status(e.statusCode || 500).json({
                error: "Multi-dimension analysis failed",
                message: e?.message || String(e),
                statusCode: e?.statusCode,
                modelTried: e?.model,
                details: e?.details,
            });
        }
    }
);

module.exports = {
    analyzeSingleDimension,
    analyzeSingleDimensionWithMarketContext,
    findCrossDimensionalPatterns,
    geminiAnalyzeMultiDimension
};
