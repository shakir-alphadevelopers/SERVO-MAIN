// backend/functions/modules/ai/csv.js
// Gemini CSV Analysis - BULLETPROOF IMPLEMENTATION
// Features: Layered validation, structured errors, memory-safe processing

const { onRequest } = require("firebase-functions/v2/https");
const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { consumeCredit } = require("../shared/credits");
const { handleConsumptionError } = require("../billing/helpers");
const { verifyAuth, verifyWorkspaceAccess, handleAuthError } = require("../shared/authMiddleware");
const { validateCsv, sendCsvValidationError } = require("../shared/csvValidator");
const { geminiApiKey, safeParseJson, ANALYSIS_SCHEMA, BENCHMARK_SCHEMA } = require("./helpers");
const { buildAnalysisContext } = require("./context");
const { callGeminiTextAnalysisWithFallback, repairJsonWithGemini, uploadFileToGemini, createContextCache } = require("./gemini");
const analysis = require("../../analysis");
const {
  learnFromAnalysis,
  getAnalysisContext,
  LEARNING_THRESHOLDS
} = require("./memoryService");

// ============================================================================
// REQUEST DEDUPLICATION
// ============================================================================
const activeRequests = new Map(); // workspaceId -> { requestId, promise, timestamp }

/**
 * Deduplicate concurrent requests from same workspace
 */
async function withDeduplication(workspaceId, requestId, fn) {
  const existing = activeRequests.get(workspaceId);

  // If request from last 5 seconds exists, return that instead
  if (existing && Date.now() - existing.timestamp < 5000) {
    logger.info("csv.deduplication.reusing", {
      existingRequestId: existing.requestId,
      newRequestId: requestId
    });
    return existing.promise;
  }

  // Create new request
  const promise = fn();
  activeRequests.set(workspaceId, { requestId, promise, timestamp: Date.now() });

  try {
    const result = await promise;
    return result;
  } finally {
    // Cleanup after completion (or wait 10s)
    setTimeout(() => {
      const current = activeRequests.get(workspaceId);
      if (current?.requestId === requestId) {
        activeRequests.delete(workspaceId);
      }
    }, 10000);
  }
}

// ============================================================================
// HYBRID CONTEXT: Header Normalization and Truth Metrics
// ============================================================================

/**
 * Map common Meta Ads CSV header variations to canonical names
 */
// ✅ FIX: Use Regex patterns for robust matching (like frontend)
// COMPREHENSIVE patterns covering all Meta Ads column variations
const HEADER_PATTERNS = [
  // ========== LEADS (Priority #1!) ==========
  { regex: /^leads$/i, canonical: "leads" },
  { regex: /^meta leads$/i, canonical: "leads" },
  { regex: /^website leads$/i, canonical: "leads" },
  { regex: /^offline leads$/i, canonical: "leads" },
  { regex: /^in-app leads$/i, canonical: "leads" },

  // ========== PURCHASES ==========
  { regex: /^purchases$/i, canonical: "purchases" },
  { regex: /^website purchases$/i, canonical: "purchases" },
  { regex: /^offline purchases$/i, canonical: "purchases" },
  { regex: /^meta purchases$/i, canonical: "purchases" },
  { regex: /^in-app purchases$/i, canonical: "purchases" },

  // ========== RESULTS (Fallback conversion) ==========
  // EXCLUDE "Cost per results", "Result indicator"
  { regex: /^results$/i, canonical: "results" },

  // ========== CONVERSIONS ==========
  { regex: /^conversions$/i, canonical: "conversions" },

  // ========== SPEND (with currency variations) ==========
  { regex: /^amount spent/i, canonical: "spend" },  // Matches "Amount spent (EUR)"
  { regex: /^spend$/i, canonical: "spend" },
  { regex: /^cost$/i, canonical: "spend" },

  // ========== REVENUE ==========
  { regex: /^purchases conversion value$/i, canonical: "revenue" },
  { regex: /^in-app purchases conversion value$/i, canonical: "revenue" },
  { regex: /^website purchases conversion value$/i, canonical: "revenue" },
  { regex: /^offline purchases conversion value$/i, canonical: "revenue" },
  { regex: /^meta purchase conversion value$/i, canonical: "revenue" },
  { regex: /^conversion value$/i, canonical: "revenue" },
  { regex: /^revenue$/i, canonical: "revenue" },

  // ========== CLICKS ==========
  { regex: /^clicks \(all\)$/i, canonical: "clicks" },
  { regex: /^clicks$/i, canonical: "clicks" },
  { regex: /^link clicks$/i, canonical: "linkClicks" },
  { regex: /^outbound clicks$/i, canonical: "outboundClicks" },

  // ========== IMPRESSIONS / REACH ==========
  { regex: /^impressions$/i, canonical: "impressions" },
  { regex: /^reach$/i, canonical: "reach" },
  { regex: /^frequency$/i, canonical: "frequency" },

  // ========== RATES (CTR, CPC, CPM) ==========
  { regex: /^ctr \(all\)$/i, canonical: "ctr" },
  { regex: /^ctr$/i, canonical: "ctr" },
  { regex: /^cpc \(all\)/i, canonical: "cpc" },  // Matches "CPC (all) (EUR)"
  { regex: /^cpc$/i, canonical: "cpc" },
  { regex: /^cpm/i, canonical: "cpm" },  // Matches "CPM (cost per 1,000 impressions) (EUR)"

  // ========== COST PER METRICS (CPA, CPL) ==========
  { regex: /^cost per purchase/i, canonical: "cpa" },
  { regex: /^cost per result/i, canonical: "cpa" },
  { regex: /^cost per lead/i, canonical: "cpaLead" },
  { regex: /^cost per checkout/i, canonical: "cpaCheckout" },
  { regex: /^cost per thruplay/i, canonical: "cpaThruplay" },
  { regex: /^cost per 2-second/i, canonical: "cpaVideo2s" },
  { regex: /^cost per 3-second/i, canonical: "cpaVideo3s" },

  // ========== LANDING PAGE ==========
  { regex: /^landing page views/i, canonical: "landingPageViews" },

  // ========== CHECKOUTS ==========
  { regex: /^checkouts initiated$/i, canonical: "checkouts" },
  { regex: /^in-app checkouts initiated$/i, canonical: "checkouts" },
  { regex: /^website checkouts initiated$/i, canonical: "checkouts" },
  { regex: /^offline checkouts initiated$/i, canonical: "checkouts" },
  { regex: /^meta checkouts initiated$/i, canonical: "checkouts" },

  // ========== VIDEO METRICS ==========
  { regex: /^video plays$/i, canonical: "videoPlays" },
  { regex: /^video plays at 25%$/i, canonical: "videoP25" },
  { regex: /^video plays at 50%$/i, canonical: "videoP50" },
  { regex: /^video plays at 75%$/i, canonical: "videoP75" },
  { regex: /^video plays at 95%$/i, canonical: "videoP95" },
  { regex: /^video plays at 100%$/i, canonical: "videoP100" },
  { regex: /^video average play time$/i, canonical: "avgWatchTime" },
  { regex: /^thruplays$/i, canonical: "thruPlays" },
  { regex: /^2-second continuous video plays$/i, canonical: "video2s" },
  { regex: /^3-second video plays$/i, canonical: "video3s" },

  // ========== STRUCTURE / IDENTIFIERS ==========
  { regex: /^campaign name$/i, canonical: "campaignName" },
  { regex: /^campaign id$/i, canonical: "campaignId" },
  { regex: /^ad set name$/i, canonical: "adsetName" },
  { regex: /^ad set id$/i, canonical: "adsetId" },
  { regex: /^ad name$/i, canonical: "adName" },
  { regex: /^ad id$/i, canonical: "adId" },
  { regex: /^objective$/i, canonical: "objective" },
  { regex: /^platform$/i, canonical: "platform" },

  // ========== DATES ==========
  { regex: /^reporting starts$/i, canonical: "dateStart" },
  { regex: /^reporting ends$/i, canonical: "dateEnd" },
];

/**
 * ✅ ROBUST NUMBER PARSER
 * Handles: quoted values, European format (1.000,50), N/A, dashes, empty cells
 */
function parseNumber(value) {
  // Handle null/undefined
  if (value === null || value === undefined) return 0;

  // Already a number
  if (typeof value === 'number') return isNaN(value) ? 0 : value;

  // Convert to string and clean
  let str = String(value)
    .replace(/^["']|["']$/g, '') // Remove quotes
    .trim();

  // Empty or placeholder values
  if (!str || str === '-' || str.toLowerCase() === 'n/a' || str === '00:00:00') return 0;

  // Remove all non-numeric except . , -
  str = str.replace(/[^0-9.,-]/g, '');

  if (!str) return 0;

  // Detect format (European vs US)
  const lastComma = str.lastIndexOf(',');
  const lastDot = str.lastIndexOf('.');

  if (lastComma > lastDot) {
    // European format: 1.000,50 → 1000.50
    str = str.replace(/\./g, '').replace(',', '.');
  } else {
    // US format: 1,000.50 → 1000.50
    str = str.replace(/,/g, '');
  }

  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

/**
 * Normalize a header string to its canonical name
 */
function normalizeHeader(header) {
  if (!header) return null;
  const trimmed = header.trim();

  // Try finding a matching pattern
  for (const pattern of HEADER_PATTERNS) {
    if (pattern.regex.test(trimmed)) {
      // Check exclusion if exists
      if (pattern.exclude && pattern.exclude.test(trimmed)) {
        continue;
      }
      return pattern.canonical;
    }
  }

  return null;
}

/**
 * Build representative file context (max 500 rows)
 * Captures: Top Spend, Top Conversions, Extremes, Random Fill
 */
function buildFileContextRows(rows) {
  const MAX_ROWS = 500;

  if (!rows || rows.length <= MAX_ROWS) return rows;

  const selectedIndices = new Set();
  const selectedRows = [];

  const addRow = (row, index) => {
    if (!selectedIndices.has(index)) {
      selectedIndices.add(index);
      selectedRows.push(row);
    }
  };

  // 1. Top 150 by Spend
  rows
    .map((r, i) => ({ ...r, _originalIndex: i }))
    .sort((a, b) => (b.spend || 0) - (a.spend || 0))
    .slice(0, 150)
    .forEach(r => addRow(rows[r._originalIndex], r._originalIndex));

  // 2. Top 120 by Conversions (or Results/Purchases)
  rows
    .map((r, i) => ({ ...r, _originalIndex: i }))
    .sort((a, b) => {
      const convA = (a.conversions || 0) + (a.results || 0) + (a.purchases || 0);
      const convB = (b.conversions || 0) + (b.results || 0) + (b.purchases || 0);
      return convB - convA;
    })
    .slice(0, 120)
    .forEach(r => addRow(rows[r._originalIndex], r._originalIndex));

  // 3. Extremes (Highest/Lowest CTR/ROAS) - 40 each
  // High ROAS
  rows
    .map((r, i) => ({ ...r, _originalIndex: i }))
    .sort((a, b) => (b.roas || 0) - (a.roas || 0))
    .slice(0, 40)
    .forEach(r => addRow(rows[r._originalIndex], r._originalIndex));

  // High CTR
  rows
    .map((r, i) => ({ ...r, _originalIndex: i }))
    .sort((a, b) => (b.ctr || 0) - (a.ctr || 0))
    .slice(0, 40)
    .forEach(r => addRow(rows[r._originalIndex], r._originalIndex));

  // 4. Random Fill to reach MAX_ROWS
  let attempts = 0;
  while (selectedRows.length < MAX_ROWS && attempts < rows.length * 2) {
    const randomIndex = Math.floor(Math.random() * rows.length);
    addRow(rows[randomIndex], randomIndex);
    attempts++;
  }

  // maintain original order for readability
  return selectedRows.sort((a, b) => {
    const idxA = rows.indexOf(a);
    const idxB = rows.indexOf(b);
    return idxA - idxB;
  });
}

/**
 * Parse CSV text into array of row objects with normalized keys
 * ✅ IMPROVED: Uses robust parseNumber, adds logging for debugging
 */
function parseCsvToRows(csvText, delimiter = ",", requestId = "unknown") {
  if (!csvText) return [];

  const lines = csvText.split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) return []; // Need header + at least one data row

  // Parse header line
  const headerLine = lines[0];
  const rawHeaders = headerLine.split(delimiter).map(h => h.trim());

  // Build column index -> canonical name mapping
  // Build column index -> canonical name mapping
  const columnMap = {};
  const mappedColumns = [];

  // ✅ DEBUG: Log header matching process
  logger.info("csv.parsing.start", { requestId, rawHeaders });

  rawHeaders.forEach((header, index) => {
    const canonical = normalizeHeader(header);
    // Explicitly log leads detection attempts for debugging
    if (/leads/i.test(header)) {
      logger.info("csv.header_match_attempt", {
        header,
        canonical: canonical || 'NO_MATCH',
        isLeads: canonical === 'leads'
      });
    }

    if (canonical) {
      columnMap[index] = canonical;
      mappedColumns.push({ original: header, canonical, index });
    }
  });

  // Log column detection - ENHANCED for debugging leads issue
  const leadsColumn = mappedColumns.find(c => c.canonical === 'leads');
  const resultsColumn = mappedColumns.find(c => c.canonical === 'results');
  const purchasesColumn = mappedColumns.find(c => c.canonical === 'purchases');

  logger.info("csv.column_mapping", {
    requestId,
    totalRawHeaders: rawHeaders.length,
    mappedCount: mappedColumns.length,
    // ✅ DEBUG: Explicitly log conversion columns
    conversionColumns: {
      leads: leadsColumn ? leadsColumn.original : 'NOT_FOUND',
      results: resultsColumn ? resultsColumn.original : 'NOT_FOUND',
      purchases: purchasesColumn ? purchasesColumn.original : 'NOT_FOUND'
    },
    mappedColumns: mappedColumns.slice(0, 15),
    sampleHeaders: rawHeaders.slice(0, 10)
  });

  // Parse data rows
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(delimiter);
    const row = {};

    for (const [indexStr, canonical] of Object.entries(columnMap)) {
      const index = parseInt(indexStr, 10);
      if (index < values.length) {
        // ✅ Use robust parseNumber
        row[canonical] = parseNumber(values[index]);
      }
    }

    if (Object.keys(row).length > 0) {
      rows.push(row);
    }

    // Log first 3 rows for debugging
    if (i <= 3) {
      logger.info("csv.row_sample", {
        requestId,
        rowIndex: i,
        leads: row.leads,
        purchases: row.purchases,
        results: row.results,
        conversions: row.conversions,
        spend: row.spend
      });
    }
  }

  logger.info("csv.parsing_complete", {
    requestId,
    totalRows: rows.length,
    sampleRow: rows[0] || {}
  });

  return rows;
}



/**
 * Advanced truth metrics with outlier detection & validation
 */
function computeValidatedTruthMetrics(rows, options = {}) {
  const { fileName = 'unknown', fileIndex = 0 } = options;

  // Step 1: Basic aggregation
  const basic = computeTruthMetrics(rows); // Existing logic reused

  // Step 2: Outlier detection
  const outliers = detectOutliers(rows);

  // Step 3: Statistical validation
  const validation = validateMetrics(basic, rows.length);

  // Step 4: Compute confidence intervals
  const confidence = computeConfidenceIntervals(rows);

  return {
    ...basic,
    _validation: {
      isReliable: validation.isReliable,
      flags: validation.flags,
      outliers: {
        count: outliers.length,
        examples: outliers.slice(0, 3), // First 3 for logging
        totalImpact: outliers.reduce((sum, o) => sum + o.impact, 0)
      },
      confidence: {
        spend: confidence.spend,
        roas: confidence.roas,
        conversions: confidence.conversions
      },
      metadata: {
        fileName,
        fileIndex,
        sampleSize: rows.length,
        dataQuality: rows.length > 100 ? 'good' : rows.length > 50 ? 'adequate' : 'limited'
      }
    }
  };
}

/**
 * Basic Truth Metrics computation (Reused internal logic)
 * ✅ FIX: Now sums leads + purchases + results + conversions for total
 */
function computeTruthMetrics(rows) {
  let totalSpend = 0;
  let totalRevenue = 0;
  let totalImpressions = 0;
  let totalClicks = 0;
  let totalLinkClicks = 0;
  let totalReach = 0;

  // Track conversion types separately
  let totalLeads = 0;
  let totalPurchases = 0;
  let totalResults = 0;
  let totalConversionsRaw = 0; // Direct "conversions" column

  for (const row of rows) {
    totalSpend += row.spend || 0;
    totalRevenue += row.revenue || 0;
    totalImpressions += row.impressions || 0;
    totalClicks += row.clicks || 0;
    totalLinkClicks += row.linkClicks || 0;
    totalReach += row.reach || 0;

    // ✅ FIX: Track each conversion type separately
    totalLeads += row.leads || 0;
    totalPurchases += row.purchases || 0;
    totalResults += row.results || 0;
    totalConversionsRaw += row.conversions || 0;
  }

  // ✅ FIX: Total conversions = sum of all conversion types
  // If leads or purchases exist, use those. Otherwise fallback to results or conversions column.
  let totalConversions;
  if (totalLeads > 0 || totalPurchases > 0) {
    totalConversions = totalLeads + totalPurchases;
  } else if (totalResults > 0) {
    totalConversions = totalResults;
  } else {
    totalConversions = totalConversionsRaw;
  }

  // Log conversion totals for debugging
  logger.info("csv.conversion_totals", {
    totalLeads,
    totalPurchases,
    totalResults,
    totalConversionsRaw,
    totalConversions,
    calculationMethod: (totalLeads + totalPurchases) > 0 ? 'leads_plus_purchases'
      : totalResults > 0 ? 'results_fallback'
        : 'conversions_column'
  });

  // Calculate derived metrics
  const roas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
  const ctrLink = totalImpressions > 0 ? (totalLinkClicks / totalImpressions) * 100 : 0;
  const cpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
  const cpm = totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0;
  const cpa = totalConversions > 0 ? totalSpend / totalConversions : 0;

  return {
    spend: Math.round(totalSpend * 100) / 100,
    revenue: Math.round(totalRevenue * 100) / 100,
    impressions: Math.round(totalImpressions),
    clicks: Math.round(totalClicks),
    linkClicks: Math.round(totalLinkClicks),
    conversions: Math.round(totalConversions),
    leads: Math.round(totalLeads),       // ✅ NEW: Granular tracking
    purchases: Math.round(totalPurchases), // ✅ NEW: Granular tracking
    reach: Math.round(totalReach),
    roas: Math.round(roas * 100) / 100,
    ctr: Math.round(ctr * 100) / 100,
    ctrLink: Math.round(ctrLink * 100) / 100,
    cpc: Math.round(cpc * 100) / 100,
    cpm: Math.round(cpm * 100) / 100,
    cpa: Math.round(cpa * 100) / 100,
  };
}


/**
 * Detect statistical outliers using IQR method
 */
function detectOutliers(rows) {
  const outliers = [];

  // Check spend outliers
  const spends = rows.map(r => r.spend || 0).filter(s => s > 0).sort((a, b) => a - b);
  if (spends.length > 4) {
    const q1 = spends[Math.floor(spends.length * 0.25)];
    const q3 = spends[Math.floor(spends.length * 0.75)];
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    rows.forEach((row, idx) => {
      const spend = row.spend || 0;
      if (spend > 0 && (spend < lowerBound || spend > upperBound)) {
        outliers.push({
          type: 'spend',
          rowIndex: idx,
          value: spend,
          bounds: [lowerBound, upperBound],
          impact: spend // How much it affects total
        });
      }
    });
  }

  // Check ROAS outliers (values >20 or <0.1 are suspicious)
  rows.forEach((row, idx) => {
    const spend = row.spend || 0;
    const revenue = row.revenue || 0;
    if (spend > 0) {
      const roas = revenue / spend;
      if (roas > 20 || (roas > 0 && roas < 0.1)) {
        outliers.push({
          type: 'roas',
          rowIndex: idx,
          value: roas,
          reason: roas > 20 ? 'unrealistically_high' : 'suspiciously_low',
          impact: Math.abs(revenue - spend) // Deviation impact
        });
      }
    }
  });

  return outliers;
}

/**
 * Validate computed metrics for sanity
 */
function validateMetrics(metrics, rowCount) {
  const flags = [];
  let isReliable = true;

  // Flag 1: ROAS out of realistic range
  if (metrics.roas > 15) {
    flags.push({
      metric: 'roas',
      issue: 'exceptionally_high',
      value: metrics.roas,
      threshold: 15,
      suggestion: 'Verify revenue tracking or currency mismatch'
    });
    isReliable = false;
  }

  if (metrics.roas > 0 && metrics.roas < 0.5) {
    flags.push({
      metric: 'roas',
      issue: 'very_low',
      value: metrics.roas,
      threshold: 0.5,
      suggestion: 'Campaign may be unprofitable or in learning phase'
    });
  }

  // Flag 2: CPA suspiciously low
  if (metrics.cpa > 0 && metrics.cpa < 1) {
    flags.push({
      metric: 'cpa',
      issue: 'suspiciously_low',
      value: metrics.cpa,
      threshold: 1,
      suggestion: 'Verify conversion tracking setup'
    });
  }

  // Flag 3: CTR out of normal range
  if (metrics.ctr > 10) {
    flags.push({
      metric: 'ctr',
      issue: 'abnormally_high',
      value: metrics.ctr,
      threshold: 10,
      suggestion: 'Possible click fraud or bot traffic'
    });
    isReliable = false;
  }

  // Flag 4: Small sample size
  if (rowCount < 20) {
    flags.push({
      metric: 'sample_size',
      issue: 'limited_data',
      value: rowCount,
      threshold: 20,
      suggestion: 'Results may not be statistically significant'
    });
  }

  // Flag 5: Zero conversions with high spend
  if (metrics.conversions === 0 && metrics.spend > 100) {
    flags.push({
      metric: 'conversions',
      issue: 'no_conversions_despite_spend',
      value: 0,
      spend: metrics.spend,
      suggestion: 'Check conversion tracking or campaign setup'
    });
  }

  return { isReliable, flags };
}

/**
 * Compute confidence intervals for key metrics
 */
function computeConfidenceIntervals(rows) {
  // For spend: use mean ± 1.96 * SE (95% CI)
  const spends = rows.map(r => r.spend || 0);
  const meanSpend = spends.reduce((a, b) => a + b, 0) / spends.length;
  const stdSpend = Math.sqrt(
    spends.reduce((sum, s) => sum + Math.pow(s - meanSpend, 2), 0) / spends.length
  );
  const seSpend = stdSpend / Math.sqrt(spends.length);

  return {
    spend: {
      mean: meanSpend,
      lower: Math.max(0, meanSpend - 1.96 * seSpend),
      upper: meanSpend + 1.96 * seSpend,
      confidence: 0.95
    },
    // Similar for roas, conversions...
    roas: computeMetricCI(rows.map(r => {
      const s = r.spend || 0;
      const rev = r.revenue || 0;
      return s > 0 ? rev / s : 0;
    })),
    conversions: computeMetricCI(rows.map(r => r.conversions || 0))
  };
}

function computeMetricCI(values) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const std = Math.sqrt(
    values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
  );
  const se = std / Math.sqrt(values.length);

  return {
    mean,
    lower: Math.max(0, mean - 1.96 * se),
    upper: mean + 1.96 * se,
    confidence: 0.95
  };
}

/**
 * Build fallback response when Gemini fails
 */
function buildFallbackResponse(truthMetrics, requestId, error) {
  return {
    partial: true,
    truthMetrics,
    key_metrics: {
      spend: truthMetrics.spend.toFixed(2),
      revenue: truthMetrics.revenue.toFixed(2),
      roas: truthMetrics.roas.toFixed(2),
      conversions: String(truthMetrics.conversions),
      cpa: truthMetrics.cpa.toFixed(2),
    },
    executiveVerdict: "Analysis could not be completed. Key metrics are shown from your data.",
    executive_summary: "Analysis could not be completed. Key metrics are shown from your data.",
    executive_verdict: {
      headline: "Partial Analysis",
      summary: "AI insights unavailable. Showing calculated metrics only."
    },
    deepInsights: createFallbackInsights(truthMetrics),
    strategic_grid: [],   // ✅ Always present - prevents frontend crash
    action_center: [],    // ✅ Always present - prevents frontend crash
    suggested_actions: [], // ✅ Fix: Satisfy Meta Action Center schema
    integrated_score: 0,
    error_detail: error?.message || "AI analysis unavailable",
    _meta: {
      requestId,
      fallback: true,
      truthMetrics,
    },
  };
}

/**
 * Create fallback insights from truthMetrics when AI analysis fails
 */
function createFallbackInsights(metrics) {
  const insights = [];

  // ROAS insight
  const roas = parseFloat(metrics.roas) || 0;
  if (roas > 0) {
    insights.push({
      title: 'Return on Ad Spend',
      observation: `Campaign achieved ${roas.toFixed(2)}x ROAS.`,
      conclusion: roas >= 2 ? 'Strong return on investment.' : roas >= 1 ? 'Campaign is profitable but has room to improve.' : 'Campaign is not yet profitable.',
      recommendation: roas >= 2 ? 'Consider scaling budget on top performers.' : 'Optimize targeting and creative to improve returns.',
      confidence: 'Medium',
      projectedImpact: roas >= 2 ? 'High' : 'Medium',
      category: 'EFFICIENCY',
      insightType: roas >= 1.5 ? 'DRIVER' : 'RISK'
    });
  }

  // CPA insight
  const cpa = parseFloat(metrics.cpa) || 0;
  const conversions = parseInt(metrics.conversions) || 0;
  if (cpa > 0 && conversions > 0) {
    insights.push({
      title: 'Cost per Acquisition Analysis',
      observation: `Achieved ${conversions} conversions at €${cpa.toFixed(2)} CPA.`,
      conclusion: 'Review CPA against your target to assess performance.',
      recommendation: 'Compare against industry benchmarks and historical performance.',
      confidence: 'Medium',
      projectedImpact: 'Medium',
      category: 'CONVERSION',
      insightType: 'OPPORTUNITY'
    });
  }

  // CTR insight
  const ctr = parseFloat(metrics.ctr) || 0;
  if (ctr > 0) {
    insights.push({
      title: 'Click-Through Rate Performance',
      observation: `Campaign CTR is ${ctr.toFixed(2)}%.`,
      conclusion: ctr >= 2 ? 'Above average engagement with ads.' : ctr >= 1 ? 'Average engagement levels.' : 'Low engagement - review creative.',
      recommendation: ctr < 2 ? 'Test new ad creative and messaging to improve engagement.' : 'Maintain current creative approach.',
      confidence: 'Medium',
      projectedImpact: ctr >= 2 ? 'High' : 'Medium',
      category: 'ENGAGEMENT',
      insightType: ctr >= 1.5 ? 'DRIVER' : ctr < 0.5 ? 'RISK' : 'OPPORTUNITY'
    });
  }

  return insights;
}

// ============================================================================
// ADAPTIVE INTEGRATED SCORE (AIS) - BACKEND ENGINE
// ============================================================================

/**
 * Calculate Adaptive Integrated Score (AIS)
 * Backend-driven scoring that never penalizes missing data.
 * @param {Object} breakdown - AI estimated scores { performance, delivery, creative, structure }
 * @param {Array<string>} availableColumns - List of canonical column headers present
 */
function calculateAdaptiveIntegratedScore(breakdown, availableColumns) {
  const cols = new Set(availableColumns || []);

  // 1. Availability Rules (Strict Backend Logic)
  // Performance: Needs Spend AND (Conversions OR Revenue)
  const hasConversionSignal = cols.has('leads') || cols.has('purchases') || cols.has('results') || cols.has('conversions') || cols.has('revenue');
  const hasPerformance = cols.has('spend') && hasConversionSignal;

  // Delivery: Needs Impressions OR Clicks (usually widely available)
  const hasDelivery = cols.has('impressions') || cols.has('clicks') || cols.has('reach');

  // Creative: Needs Ad or Creative Identifiers
  const hasCreative = cols.has('adId') || cols.has('adName') || cols.has('creativeId') || cols.has('ad_name') || cols.has('ad_id');

  // Structure: Needs Campaign or AdSet Identifiers
  const hasStructure = cols.has('campaignId') || cols.has('campaignName') || cols.has('adsetId') || cols.has('adsetName') || cols.has('ad_set_name');

  const availability = {
    performance: hasPerformance,
    delivery: hasDelivery,
    creative: hasCreative,
    structure: hasStructure
  };

  // 2. Definitions & Weighing
  const definitions = [
    { key: 'performance', label: 'Performance', baseWeight: 0.40 },
    { key: 'delivery', label: 'Delivery', baseWeight: 0.25 },
    { key: 'creative', label: 'Creative', baseWeight: 0.20 },
    { key: 'structure', label: 'Structure', baseWeight: 0.15 }
  ];

  // 3. Score Processing
  let totalBaseWeight = 0;
  const processedDimensions = definitions.map(def => {
    const isAvailable = availability[def.key];
    // AI Score (0-100) or 0 if unavailable
    let rawScore = (breakdown && breakdown[def.key]) ? Number(breakdown[def.key]) : 0;

    // Safety clamp
    if (isNaN(rawScore)) rawScore = 0;
    if (rawScore > 100) rawScore = 100;
    if (rawScore < 0) rawScore = 0;

    if (isAvailable) {
      totalBaseWeight += def.baseWeight;
    }

    return {
      name: def.label,
      score: isAvailable ? rawScore : 0,
      available: isAvailable,
      baseWeight: def.baseWeight,
      excludedReason: isAvailable ? undefined : `${def.label}-level data not available in this analysis.`
    };
  });

  // 4. Normalization (The "Adaptive" Part)
  let weightedScoreSum = 0;
  const dimensions = processedDimensions.map(dim => {
    let normalizedWeight = 0;
    if (totalBaseWeight > 0 && dim.available) {
      normalizedWeight = dim.baseWeight / totalBaseWeight;
      weightedScoreSum += dim.score * normalizedWeight;
    }
    return {
      ...dim,
      normalizedWeight
    };
  });

  // 5. Final State determination
  const unavailableCount = processedDimensions.filter(d => !d.available).length;
  let state = 'ok';
  if (totalBaseWeight === 0) state = 'no-signal';
  else if (unavailableCount > 0) state = 'partial';

  return {
    aisScore: weightedScoreSum,
    displayScore: Math.round(weightedScoreSum),
    state,
    dimensions
  };
}

// ============================================================================
// ERROR RESPONSE HELPERS
// ============================================================================

/**
 * Create structured error response
 */
function createErrorResponse(res, statusCode, errorCode, userMessage, details = {}) {
  return res.status(statusCode).json({
    error: userMessage,
    code: errorCode,
    details,
  });
}

/**
 * Wrap async handler with timeout protection
 */
async function withTimeout(promise, timeoutMs, errorMessage) {
  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(errorMessage));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId);
    return result;
  } catch (e) {
    clearTimeout(timeoutId);
    throw e;
  }
}

// ============================================================================
// MAIN ENDPOINT
// ============================================================================

// ============================================================================
// CORE PIPELINE (Reusable for Batch)
// ============================================================================

/**
 * Internal Pipeline function that returns the result OBJECT (does not send res)
 * Throws errors that should be caught and converted to responses.
 */
async function runCsvAnalysisPipeline({
  uid,
  workspaceId,
  csvText,
  datasetMeta,
  language,
  analysisType,
  source,
  requestId,
  apiKey,
  useCache = false,
  skipConsumption = false, // Support for batch mode
  skipSearch = false, // Skip search phase (use cached benchmarks)
  cachedBenchmarks = null, // Optional: benchmarks from batch search
  entityMap = null // ✅ Added for Meta ID context
}) {
  const startTime = Date.now();

  // ✅ FIX: Declare variables that are used later to prevent global leakage
  let userPrompt = "";
  let fileData = null;
  let resultText = "";

  // ✅ DEBUG: Validate schema before use
  try {
    JSON.stringify(ANALYSIS_SCHEMA);
    // logger.info("csv.schema.valid", { requestId }); // reducing log noise
  } catch (schemaError) {
    logger.error("csv.schema.invalid", { requestId, error: schemaError.message });
  }

  // 🔍 DEBUG: Log raw size
  logger.info("csv.pipeline.start", { requestId, rawCsvLength: csvText ? csvText.length : 0, analysisType });

  // ✂️ TRUNCATION: Prevent huge payloads from hitting 400 Bad Request
  // Limit to ~500KB or 20k rows approximate
  const MAX_CSV_LENGTH = 500000;
  let processedCsv = csvText;

  if (csvText && csvText.length > MAX_CSV_LENGTH) {
    const lines = csvText.split('\n');
    const header = lines[0];
    const dataLines = lines.slice(1);

    // Rough estimation: keep header + first N chars that fit
    let truncated = header + '\n';
    let currentLen = truncated.length;

    for (const line of dataLines) {
      if (currentLen + line.length > MAX_CSV_LENGTH) break;
      truncated += line + '\n';
      currentLen += line.length + 1;
    }
    processedCsv = truncated;

    logger.warn("csv.truncated", {
      requestId,
      originalLength: csvText.length,
      truncatedLength: processedCsv.length,
      originalRows: lines.length,
      truncatedRows: processedCsv.split('\n').length
    });
  } else {
    processedCsv = csvText;
  }

  // Determine the analysis step
  const step = analysisType || "performance";

  // =================================================================
  // CSV Validation
  // =================================================================
  const validationResult = validateCsv(processedCsv, { requestId });

  if (!validationResult.valid) {
    logger.info("csv.validation.failed", { requestId, errorCode: validationResult.error.code });
    const err = new Error(validationResult.error.userMessage);
    err.code = "CSV_VALIDATION_ERROR";
    err.details = validationResult.error;
    throw err;
  }

  // Log validation metadata
  logger.info("csv.validation.success", { requestId, ...validationResult.metadata });

  // =================================================================
  // Compute Truth Metrics
  // =================================================================
  const parsedRows = parseCsvToRows(
    validationResult.csvText,
    validationResult.metadata.delimiter || ","
  );

  const truthMetrics = computeValidatedTruthMetrics(parsedRows, {
    fileName: datasetMeta?.name || "CSV Upload"
  });

  // =================================================================
  // Consume Credit
  // =================================================================
  if (!skipConsumption) {
    await consumeCredit(uid, workspaceId);
  }

  // =================================================================
  // Build Context
  // =================================================================
  const useFileApi = Buffer.byteLength(validationResult.csvText) > 10_000;
  const isMeta = String(source || "").toLowerCase() === "meta" || String(analysisType || "").toLowerCase() === "meta";
  const type = isMeta ? "meta" : "csv";

  const analysisContext = buildAnalysisContext({
    requestId,
    source: isMeta ? "meta" : "csv",
    step: step,
    targetLanguage: language === "LV" ? "lv" : "en",
    datasetMeta: datasetMeta || null,
    csvMeta: {
      totalRows: validationResult.metadata.totalRows,
      usedRows: validationResult.metadata.usedRows,
      columns: validationResult.metadata.columns,
      truncated: validationResult.metadata.truncated,
    },
    csvData: useFileApi ? "[Data provided via File API Attachment]" : validationResult.csvText,
    truthMetrics,
    entityMap // ✅ Passed to context
  });

  // =================================================================
  // Get Prompt
  // =================================================================
  const promptResult = analysis.getSystemPrompt({
    type,
    extraContext: JSON.stringify(analysisContext, null, 2),
    requestId,
  });
  const prompt = promptResult.text;
  const systemInstruction = prompt; // System instruction for Gemini API

  // Truth override
  const truthOverride = `\n\n===== SYSTEM OVERRIDE: PRE-CALCULATED METRICS (USE THESE EXACT VALUES) =====
The following metrics have been pre-calculated from the raw data. You MUST use these EXACT numbers in your JSON response.
DO NOT attempt to sum or recalculate these values yourself.

Total Spend: ${truthMetrics.spend}
Total Revenue: ${truthMetrics.revenue}
Total ROAS: ${truthMetrics.roas}
Total Impressions: ${truthMetrics.impressions}
Total Clicks: ${truthMetrics.clicks}
Total Conversions: ${truthMetrics.conversions}
CTR: ${truthMetrics.ctr}%
CPC: ${truthMetrics.cpc}
CPM: ${truthMetrics.cpm}
CPA: ${truthMetrics.cpa}

In your key_metrics output, use:
- "spend": "${truthMetrics.spend.toFixed(2)}"
- "revenue": "${truthMetrics.revenue.toFixed(2)}"
- "roas": "${truthMetrics.roas.toFixed(2)}"
- "conversions": "${truthMetrics.conversions}"
===== END SYSTEM OVERRIDE =====\n`;

  // =================================================================
  // TWO-STEP ANALYSIS (Fix for Gemini 400 Error)
  // Step 1: Search for Context (Benchmarks) - No Schema
  // Step 2: Analyze Data with Context - Strict Schema
  // =================================================================

  let searchContext = "";
  let searchSources = [];

  // STEP 1: SEARCH PHASE (Skip if using cached benchmarks)
  if (!skipSearch) {
    try {
      const searchPrompt = `
      Research task: Find 2025 Facebook Ads industry benchmarks for a company running ads with these characteristics:
      - Likely Industry/Category based on filename: "${datasetMeta?.name || 'General E-commerce'}"
      - Campaign Type: Conversion/Performance
      
      Find specifically:
      1. Average CTR (Click-Through Rate)
      2. Average CPA (Cost Per Acquisition)
      3. Average ROAS (Return on Ad Spend)
      4. Average CPM (Cost Per Mille)

      Provide a concise summary of these numbers for 2025/2026.
      `;

      logger.info("csv.pipeline.step1_search", { requestId });

      // Call Gemini with tools but NO schema
      const searchResult = await withTimeout(
        callGeminiTextAnalysisWithFallback({
          apiKey,
          prompt: searchPrompt,
          tools: [{ googleSearch: {} }],
          responseSchema: undefined, // Explicitly NO schema for search
          maxTokens: 1024,
          temperature: 0.2
        }),
        60_000, // 60s timeout for search
        "Search step timed out"
      );

      searchContext = searchResult || "No specific benchmarks found.";
      logger.info("csv.pipeline.step1_complete", { requestId, contextLength: searchContext.length });

    } catch (searchError) {
      logger.warn("csv.pipeline.step1_failed", { requestId, error: searchError.message });
      searchContext = "Industry benchmarks unavailable. Proceed with internal data analysis only.";
    }
  } else {
    // Using cached benchmarks from batch search
    searchContext = cachedBenchmarks || "Industry benchmarks: CTR 1-3%, CPA €5-50, ROAS 2-4x, CPM €5-15";
    logger.info("csv.pipeline.step1_skipped", { requestId, reason: "Using cached benchmarks", hasBenchmarks: !!cachedBenchmarks });
  }

  // Retrieve Learning Context (User Preferences & Global Patterns)
  let learningContext = "";
  let memoriesUsedForContext = [];
  try {
    const learningResult = await getAnalysisContext({
      apiKey,
      userId: uid,
      workspaceId,
      analysisType: isMeta ? 'meta' : 'csv',
      query: datasetMeta?.name || "metrics analysis"
    });
    learningContext = learningResult.contextString || "";
    memoriesUsedForContext = learningResult.memoriesUsed || [];

    logger.info("csv.learning_context.success", {
      requestId,
      memoryCount: learningResult.memoryCount || 0,
      contextLength: learningContext.length
    });
  } catch (err) {
    logger.warn("csv.learning_context.failed", {
      requestId,
      error: err.message
    });
  }

  // STEP 2: ANALYSIS PHASE
  // Incorporate search context + Truth Metrics override + Learning Context
  userPrompt = truthOverride + `
  
  CONTEXT FROM INDUSTRY RESEARCH (2025 Benchmarks):
  ${searchContext}

  CONTEXT FROM USER PREFERENCES & MEMORY:
  ${learningContext}

  ${entityMap ? `CAMPAIGN STRUCTURE (VALID META IDs):
  ${JSON.stringify(entityMap, null, 2)}
  
  CRITICAL: You MUST use the REAL Numeric IDs from the structure above for all action suggestions.
  NEVER use placeholder names like 'BG_Prospecting_Banners' as IDs.` : ''}

  CRITICAL INSTRUCTION: 
  Use the benchmarks above to validate the client's performance in your 'Deep Insights' section. 
  Compare their ${truthMetrics.ctr}% CTR and $${truthMetrics.cpa} CPA against the industry averages found.

  Analyze the attached dataset.
  `;

  // File API Logic for Step 2
  if (useFileApi) {
    try {
      const fileUri = await uploadFileToGemini({
        apiKey,
        buffer: Buffer.from(validationResult.csvText),
        mimeType: "text/csv",
        displayName: `Analysis_${requestId}`
      });
      fileData = { fileUri, mimeType: "text/csv" };

      // Re-attach context for file mode
      userPrompt = truthOverride + `
      
      CONTEXT FROM INDUSTRY RESEARCH (2025 Benchmarks):
      ${searchContext}
      
      Analyze the attached CSV file using this context. 
      NOTE: The file is attached directly to the request via File API.
      `;

    } catch (uploadError) {
      logger.warn("csv.upload.failed", { error: uploadError.message });
      // Fallback if upload fails: use sample
      fileData = buildFileContextRows(parsedRows);
    }
  } else {
    // STANDARD FLOW: Use sampled rows
    // ✅ CRITICAL FIX: Always define fileData
    fileData = buildFileContextRows(parsedRows);
    logger.info("csv.pipeline.context_built", {
      requestId,
      originalRows: parsedRows.length,
      contextRows: fileData.length
    });
  }

  try {
    logger.info("csv.pipeline.step2_request", {
      requestId,
      promptLength: userPrompt.length,
      systemInstructionLength: systemInstruction?.length || 0,
      hasSchema: !!ANALYSIS_SCHEMA,
      hasFileData: !!fileData,
      fileDataType: Array.isArray(fileData) ? 'rows' : typeof fileData,
      useFileApi
    });

    // ✅ RETRY LOGIC for Transient Network Errors
    let attempts = 0;
    const MAX_ATTEMPTS = 3;
    let lastError = null;

    while (attempts < MAX_ATTEMPTS) {
      try {
        resultText = await withTimeout(
          callGeminiTextAnalysisWithFallback({
            apiKey,
            prompt: userPrompt,
            systemInstruction,
            // STRICT SCHEMA ENABLED (No Tools)
            responseSchema: ANALYSIS_SCHEMA,
            fileData,
            tools: undefined, // CRITICAL: Ensure NO tools here
            // models: modelOverride ? [modelOverride] : undefined, // Let standard fallback handle it
            temperature: 0.4,
            maxTokens: 8192,
          }),
          480_000, // Remaining time
          "AI analysis timed out."
        );
        break; // Success!
      } catch (geminiError) {
        attempts++;
        lastError = geminiError;
        const errorMsg = geminiError.message || "";
        const isNetworkErr = errorMsg.includes("net::") ||
          errorMsg.includes("network error") ||
          errorMsg.includes("timeout") ||
          errorMsg.includes("QUIC");

        if (isNetworkErr && attempts < MAX_ATTEMPTS) {
          const delay = Math.pow(2, attempts) * 1000;
          logger.warn("csv.gemini.retry", {
            requestId,
            attempt: attempts,
            error: errorMsg,
            nextDelay: delay
          });
          await new Promise(r => setTimeout(r, delay));
        } else {
          throw geminiError; // Fatal or non-network
        }
      }
    }
  } catch (geminiError) {
    // Return partial result
    const fallback = buildFallbackResponse(truthMetrics, requestId, geminiError);
    fallback.error_type = geminiError.message.includes("timed out") ? "timeout" : "ai_error";
    return fallback;
  }

  // =================================================================
  // Parse & Repair
  // =================================================================
  let parsed = safeParseJson(resultText);
  if (!parsed.ok) {
    const repairedText = await repairJsonWithGemini({ apiKey, brokenText: resultText });
    parsed = safeParseJson(repairedText);
  }

  if (!parsed.ok) {
    // Fallback
    const fallback = buildFallbackResponse(truthMetrics, requestId, { message: parsed.error });
    fallback.error_type = "parse_error";
    return fallback;
  }

  // ✅ ENHANCED VALIDATION: Check if the report contains meaningful content
  const isReportValid = (parsed.data.deepInsights?.length > 0 || parsed.data.suggested_actions?.length > 0);
  if (!isReportValid) {
    logger.warn("csv.pipeline.validation_failed", {
      requestId,
      fileName: datasetMeta?.name, // Use datasetMeta.name for single file context
      insightsCount: parsed.data.deepInsights?.length || 0,
      actionsCount: parsed.data.suggested_actions?.length || 0,
      hasVerdict: !!parsed.data.executive_verdict?.headline,
      error: "Report contains 0 insights and 0 actions"
    });
    // Optionally, you could throw an error or return a more specific fallback here
    // For now, we'll proceed, but the warning indicates a potential issue.
  }

  // =================================================================
  // Final Formatting & AIS Calculation
  // =================================================================
  const processingTimeMs = Date.now() - startTime;

  // Merge truth metrics
  const aiKeyMetrics = parsed.data.key_metrics || {};
  const mergedKeyMetrics = {
    ...aiKeyMetrics,
    spend: truthMetrics.spend.toFixed(2),
    revenue: truthMetrics.revenue.toFixed(2),
    roas: truthMetrics.roas.toFixed(2),
    conversions: String(truthMetrics.conversions),
    impressions: String(truthMetrics.impressions),
    clicks: String(truthMetrics.clicks),
    ctr: truthMetrics.ctr.toFixed(2),
    cpc: truthMetrics.cpc.toFixed(2),
    cpm: truthMetrics.cpm.toFixed(2),
    cpa: truthMetrics.cpa.toFixed(2),
  };

  // Calculate AIS (Backend Driven)
  const availableColumns = parsedRows.length > 0 ? Object.keys(parsedRows[0]) : [];
  const aisResult = calculateAdaptiveIntegratedScore(parsed.data.score_breakdown, availableColumns);

  // 6. AUTO-LEARNING LOOP
  // Learn from the analysis result (high scores, etc.)
  const effectiveScore = typeof aisResult === 'object'
    ? (aisResult.displayScore || aisResult.aisScore || 0)
    : (typeof aisResult === 'number' ? aisResult : 0);

  logger.info("csv.learning.attempt", {
    requestId,
    userId: uid,
    score: effectiveScore,
    threshold: LEARNING_THRESHOLDS?.AUTO_LEARN_MIN_SCORE || 70,
    willLearn: effectiveScore >= (LEARNING_THRESHOLDS?.AUTO_LEARN_MIN_SCORE || 70),
    hasAnalysisResult: !!parsed.data,
    analysisType: isMeta ? 'meta' : 'csv_single'
  });

  try {
    const learningResult = await learnFromAnalysis({
      apiKey,
      userId: uid,
      workspaceId,
      analysisType: isMeta ? 'meta' : 'csv_single',
      analysisResult: parsed.data,
      inputContext: {
        name: datasetMeta?.name || 'CSV Analysis',
        rows: validationResult.metadata.usedRows,
        fileName: datasetMeta?.name,
        source: source || 'csv'
      },
      score: effectiveScore
    });

    logger.info("csv.learning.complete", {
      requestId,
      userId: uid,
      score: effectiveScore,
      learnedPatterns: learningResult?.learned || 0,
      errors: learningResult?.errors
    });
  } catch (err) {
    logger.error("csv.learning.failed", {
      requestId,
      userId: uid,
      error: err.message,
      stack: err.stack?.substring(0, 500)
    });
  }

  return {
    ...parsed.data,
    integrated_score: aisResult, // Override with full AIS object
    key_metrics: mergedKeyMetrics,
    truthMetrics,
    _meta: {
      requestId,
      processingTimeMs,
      rowsAnalyzed: validationResult.metadata.usedRows,
      warnings: validationResult.warnings.length > 0 ? validationResult.warnings : undefined,
      truthMetrics
    }
  };
}

// ============================================================================
// MAIN ENDPOINT (SINGLE)
// ============================================================================

exports.geminiAnalyzeCsv = onRequest(
  { secrets: [geminiApiKey], timeoutSeconds: 540, memory: "2GiB" },
  async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

    const requestId = req.headers["x-request-id"] || crypto.randomUUID();

    // Auth & Workspace Check
    try {
      const authResult = await verifyAuth(req);
      const uid = authResult.uid;
      const { workspaceId, csvText, language, analysisType, source, datasetMeta, entityMap } = req.body || {};

      if (!workspaceId) throw new Error("MISSING_WORKSPACE");
      await verifyWorkspaceAccess(uid, workspaceId);

      // Endpoint check
      if (req.body?.imageBase64) throw new Error("WRONG_ENDPOINT_IMAGE");

      const apiKey = geminiApiKey.value();
      if (!apiKey) throw new Error("CONFIG_ERROR");

      const result = await runCsvAnalysisPipeline({
        uid,
        workspaceId,
        csvText,
        datasetMeta,
        language,
        analysisType,
        source,
        requestId,
        apiKey,
        entityMap
      });

      return res.status(200).json(result);

    } catch (e) {
      if (e.message === "MISSING_WORKSPACE") return createErrorResponse(res, 400, "MISSING_WORKSPACE", "Workspace ID is required");
      if (e.message === "WRONG_ENDPOINT_IMAGE") return createErrorResponse(res, 400, "WRONG_ENDPOINT", "Use /geminiAnalyzeImage");
      if (e.code === "CSV_VALIDATION_ERROR") return sendCsvValidationError({ valid: false, error: e.details }, res);

      // Known errors
      if (e.statusCode === 401 || e.statusCode === 403 || e.code === "auth/id-token-expired") return handleAuthError(e, res);

      logger.error("csv.unexpected.error", { requestId, error: e.message });
      return createErrorResponse(res, 500, "UNEXPECTED_ERROR", e.message);
    }
  }
);


// ============================================================================
// BATCH PROCESSING HELPERS
// ============================================================================

/**
 * Split array into small chunks for parallel processing
 */
function chunkArray(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// BATCH ENDPOINT

// ============================================================================
// BATCH ENDPOINT (NEW)
// ============================================================================

exports.geminiAnalyzeCsvBatch = onRequest(
  { secrets: [geminiApiKey], timeoutSeconds: 540, memory: "2GiB" },
  async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    const requestId = req.headers["x-request-id"] || `batch_${Date.now()}`;
    const startTime = Date.now();

    try {
      // 1. Auth
      const { uid } = await verifyAuth(req);

      // 2. Input Validation
      const { workspaceId, language, files, entityMap } = req.body;
      if (!workspaceId) return createErrorResponse(res, 400, "MISSING_WORKSPACE", "No workspace ID");
      if (!files || !Array.isArray(files) || files.length === 0) {
        return createErrorResponse(res, 400, "INVALID_INPUT", "Files array required");
      }

      await verifyWorkspaceAccess(uid, workspaceId);

      const apiKey = geminiApiKey.value();
      if (!apiKey) return createErrorResponse(res, 500, "CONFIG_ERROR", "API Key missing");

      // Consume credit once for the batch
      try {
        await consumeCredit(uid, workspaceId);
      } catch (e) {
        return handleConsumptionError(e, res);
      }

      // 3. Enable SSE with CORS support
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Request-ID, Cache-Control');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Type');

      const totalSteps = files.length + 2; // +1 search, +1 synthesis
      let completedSteps = 0;

      const sendProgress = (stage, message, data = {}) => {
        completedSteps++;
        const progress = Math.round((completedSteps / totalSteps) * 100);
        const event = {
          type: 'progress',
          progress,
          stage,
          message,
          completedSteps,
          totalSteps,
          ...data
        };
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      logger.info("csv.batch.start", { requestId, fileCount: files.length, workspaceId });

      // 4. PHASE 1: Search + Parallel Analysis
      // FIX: Separate Search and Analysis to avoid race condition ("Cannot access 'benchmarks' before initialization")

      // Step 1: Search FIRST
      sendProgress('search', 'Fetching industry benchmarks...');
      const benchmarks = await searchForBenchmarks({ language, apiKey, requestId });

      // Step 2: Analyze with CONTROLLED CONCURRENCY to avoid Gemini API rate limits
      // Process max 3 files at a time instead of all 13 simultaneously
      logger.info("csv.batch.processing_files", { count: files.length });

      // FIX for UX Gap: Send "Starting..." event so UI updates from "Fetching benchmarks"
      res.write(`data: ${JSON.stringify({
        type: 'progress',
        progress: 10,
        message: `Starting analysis of ${files.length} files...`
      })}\n\n`);

      const CONCURRENCY_LIMIT = 3;
      const CHUNKS = chunkArray(files, CONCURRENCY_LIMIT);
      const results = [];

      logger.info("csv.batch.analysis_start", {
        requestId,
        fileCount: files.length,
        concurrency: CONCURRENCY_LIMIT,
        chunkCount: CHUNKS.length
      });

      // Process chunks sequentially, but items within chunks in parallel
      for (let i = 0; i < CHUNKS.length; i++) {
        const chunk = CHUNKS[i];
        logger.info("csv.batch.chunk_start", { requestId, chunkIndex: i, chunkSize: chunk.length });

        const chunkPromises = chunk.map(async (file, indexInChunk) => {
          const globalIndex = i * CONCURRENCY_LIMIT + indexInChunk;
          const fileReqId = `${requestId}_${globalIndex}_${file.name}`;
          const fileStartTime = Date.now();

          try {
            logger.info("csv.batch.file_start", { requestId: fileReqId, fileName: file.name });

            // Wrap individual file analysis in a timeout (120s as requested)
            const result = await withTimeout(
              runCsvAnalysisPipeline({
                uid,
                workspaceId,
                csvText: file.csvText,
                datasetMeta: { name: file.name },
                language,
                analysisType: "performance",
                source: "csv",
                requestId: fileReqId,
                apiKey,
                skipConsumption: true,
                skipSearch: true,
                cachedBenchmarks: benchmarks,
                entityMap // ✅ Passed from batch request
              }),
              300_000,
              `Analysis for ${file.name} timed out after 300s`
            );

            result.file_name = file.name;
            result._meta.fileName = file.name;
            result.benchmarks = benchmarks;

            const duration = Date.now() - fileStartTime;
            logger.info("csv.batch.file_success", { requestId: fileReqId, fileName: file.name, duration });

            sendProgress('analysis', `Analyzed: ${file.name}`, { fileName: file.name });
            return result;
          } catch (err) {
            const duration = Date.now() - fileStartTime;
            logger.error("csv.batch.file_failed", { requestId: fileReqId, fileName: file.name, error: err.message, duration });

            sendProgress('error', `Failed: ${file.name}`, { fileName: file.name, error: err.message });
            return {
              file_name: file.name,
              error: err.message,
              partial: true
            };
          }
        });

        // Wait for current chunk to complete before starting next one
        const chunkResults = await Promise.all(chunkPromises);
        results.push(...chunkResults);

        // Small cooling delay (300ms) between chunks to appease Gemini rate filters
        if (i < CHUNKS.length - 1) {
          await new Promise(r => setTimeout(r, 300));
        }
      }

      const successes = results.filter(r => !r.error);
      const failures = results.filter(r => r.error);

      // 5. PHASE 2: Synthesis (only if multiple files)
      let synthesis = null;
      if (successes.length > 1) {
        sendProgress('synthesis', 'Generating cross-dimensional insights...');

        try {
          // Extract only insights (not raw data) for synthesis
          const insightsSummary = successes.map(r => ({
            dimension: r.file_name,
            headline: r.executive_verdict?.headline || '',
            topInsights: (r.deepInsights || []).slice(0, 3).map(i => i.title),
            keyMetrics: {
              spend: r.truthMetrics?.spend,
              cpa: r.truthMetrics?.cpa,
              ctr: r.truthMetrics?.ctr,
              roas: r.truthMetrics?.roas
            }
          }));

          const synthesisPrompt = `
            You are analyzing ${successes.length} dimensions of the SAME ad account.

            CRITICAL: All dimensions contain THE SAME data grouped differently.
            DO NOT sum metrics - they would be counted multiple times!

            BENCHMARKS:
            ${benchmarks}

            DIMENSION INSIGHTS:
            ${JSON.stringify(insightsSummary, null, 2)}

            PROVIDE:
            1. Executive Summary (2-3 sentences)
            2. Top 3 Cross-Dimensional Patterns
            3. Single Best Opportunity (combining insights)
            4. Single Biggest Risk
            5. Prioritized Action Plan (3 actions)

            Be concise. Max 600 words.
          `;

          synthesis = await withTimeout(
            callGeminiTextAnalysisWithFallback({
              apiKey,
              prompt: synthesisPrompt,
              maxTokens: 4096, // ✅ FIX: Increase for complex JSON
              temperature: 0.3
            }),
            120_000,  // 2 min synthesis timeout
            "Synthesis timed out"
          );

        } catch (synthError) {
          logger.warn("csv.synthesis.failed", { error: synthError.message });
          synthesis = {
            error: "Synthesis failed",
            fallback: "Review individual dimension analyses for insights."
          };
        }
      }

      // 6. Send final result
      const finalData = {
        type: 'complete',
        progress: 100,
        data: {
          results: successes,
          failures,
          benchmarks,
          synthesis,  // Cross-dimensional insights
          summary: `Processed ${successes.length} files successfully, ${failures.length} failed.`,
          duration: Date.now() - startTime
        }
      };

      res.write(`data: ${JSON.stringify(finalData)}\n\n`);
      res.end();

      logger.info("csv.batch.complete", {
        requestId,
        success: successes.length,
        failed: failures.length,
        duration: Date.now() - startTime
      });

    } catch (e) {
      logger.error("csv.batch.fatal_error", { requestId, error: e.message });

      // Send error event
      res.write(`data: ${JSON.stringify({
        type: 'error',
        error: e.message,
        code: e.statusCode || 500
      })}\n\n`);
      res.end();
    }
  }
);

// Helper function for search
async function searchForBenchmarks({ language, apiKey, requestId }) {
  const searchPrompt = `
    Find 2024-2025 Facebook Ads industry benchmarks (CTR, CPA, ROAS, CPM) for generic eCommerce if no specific industry is inferable.
    Return a list of benchmarks with specific values.
  `;

  try {
    const searchResult = await withTimeout(
      callGeminiTextAnalysisWithFallback({
        apiKey,
        prompt: searchPrompt,
        tools: [{ googleSearch: {} }],
        responseSchema: BENCHMARK_SCHEMA,
        maxTokens: 1024,
        temperature: 0.1
      }),
      60_000,
      "Search step timed out"
    );

    const parsed = safeParseJson(searchResult);
    if (parsed.ok) {
      return JSON.stringify(parsed.data);
    }

    return JSON.stringify([
      { metric: "CTR", value: "1-3%", unit: "%", context: "Industry Average (Fallback)" },
      { metric: "CPA", value: "€5-50", unit: "EUR", context: "Industry Average (Fallback)" },
      { metric: "ROAS", value: "2-4x", unit: "x", context: "Industry Average (Fallback)" },
      { metric: "CPM", value: "€5-15", unit: "EUR", context: "Industry Average (Fallback)" }
    ]);

  } catch (error) {
    logger.warn("csv.search.failed", { requestId, error: error.message });
    return JSON.stringify([
      { metric: "CTR", value: "1-3%", unit: "%", context: "Industry Average (Error Fallback)" },
      { metric: "CPA", value: "€5-50", unit: "EUR", context: "Industry Average (Error Fallback)" },
      { metric: "ROAS", value: "2-4x", unit: "x", context: "Industry Average (Error Fallback)" },
      { metric: "CPM", value: "€5-15", unit: "EUR", context: "Industry Average (Error Fallback)" }
    ]);
  }
}
