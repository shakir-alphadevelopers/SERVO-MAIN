// backend/functions/modules/shared/historyService.js
// Historical data comparison and trend detection
// Enables cross-analysis intelligence and performance forecasting

const crypto = require("crypto");
const logger = require("firebase-functions/logger");
const { getDb, now } = require("./firestore");
const admin = require("firebase-admin");

// ============================================================================
// CONFIGURATION
// ============================================================================

const HISTORY_CONFIG = {
    COLLECTION: "analysis_history",
    MAX_HISTORY_PER_WORKSPACE: 100,  // Keep last 100 analyses
    RETENTION_DAYS: 90,              // 90 day retention
};

// ============================================================================
// HISTORY STORAGE
// ============================================================================

/**
 * Store analysis result in history for future comparison
 * @param {Object} params - Storage parameters
 * @returns {Promise<string>} History entry ID
 */
async function storeAnalysisHistory(params) {
    const {
        workspaceId,
        analysisType,
        keyMetrics,
        dimensionSummaries,
        insights,
        metadata
    } = params;

    if (!workspaceId) {
        logger.warn("history.store.skip.no_workspace");
        return null;
    }

    try {
        const db = getDb();
        const historyRef = db.collection(HISTORY_CONFIG.COLLECTION);

        const entryId = crypto.randomUUID();
        const entry = {
            id: entryId,
            workspaceId,
            analysisType: analysisType || "csv",
            timestamp: now(),
            date: new Date().toISOString().split("T")[0], // YYYY-MM-DD

            // Key metrics for comparison
            metrics: {
                totalSpend: keyMetrics?.totalSpend || 0,
                totalConversions: keyMetrics?.totalConversions || 0,
                avgCTR: keyMetrics?.avgCTR || 0,
                avgCPC: keyMetrics?.avgCPC || 0,
                avgROAS: keyMetrics?.avgROAS || 0,
                avgCPA: keyMetrics?.avgCPA || 0,
            },

            // Dimension count for reference
            dimensionCount: dimensionSummaries?.length || 0,
            insightCount: insights?.length || 0,

            // Metadata
            rowCount: metadata?.rowCount || 0,
            language: metadata?.language || "ENG",
        };

        await historyRef.doc(entryId).set(entry);

        logger.info("history.store.success", {
            workspaceId,
            entryId,
            date: entry.date
        });

        return entryId;
    } catch (e) {
        logger.error("history.store.error", { error: e.message });
        return null;
    }
}

/**
 * Get historical analysis data for comparison
 * @param {string} workspaceId - Workspace ID
 * @param {number} days - Number of days to look back
 * @returns {Promise<Array>} Historical entries
 */
async function getHistoricalData(workspaceId, days = 30) {
    try {
        const db = getDb();
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const snapshot = await db
            .collection(HISTORY_CONFIG.COLLECTION)
            .where("workspaceId", "==", workspaceId)
            .where("timestamp", ">=", admin.firestore.Timestamp.fromDate(cutoffDate))
            .orderBy("timestamp", "desc")
            .limit(50)
            .get();

        return snapshot.docs.map(doc => doc.data());
    } catch (e) {
        logger.warn("history.get.error", { error: e.message });
        return [];
    }
}

// ============================================================================
// TREND DETECTION
// ============================================================================

/**
 * Detect trends by comparing current metrics with historical data
 * @param {Object} currentMetrics - Current analysis metrics
 * @param {Array} history - Historical entries
 * @returns {Object} Trend analysis
 */
function detectTrends(currentMetrics, history) {
    if (!history || history.length === 0) {
        return {
            available: false,
            message: "Not enough historical data for trend analysis",
            recommendations: [],
        };
    }

    const trends = {};
    const metricKeys = ["totalSpend", "totalConversions", "avgCTR", "avgCPC", "avgROAS", "avgCPA"];

    for (const metric of metricKeys) {
        const currentValue = currentMetrics[metric] || 0;
        const historicalValues = history
            .filter(h => h.metrics && h.metrics[metric] !== undefined)
            .map(h => h.metrics[metric]);

        if (historicalValues.length === 0) continue;

        const avgHistorical = historicalValues.reduce((a, b) => a + b, 0) / historicalValues.length;
        const lastValue = historicalValues[0] || avgHistorical;

        // Calculate percentage change
        const changeFromAvg = avgHistorical !== 0
            ? ((currentValue - avgHistorical) / avgHistorical) * 100
            : 0;
        const changeFromLast = lastValue !== 0
            ? ((currentValue - lastValue) / lastValue) * 100
            : 0;

        // Determine trend direction
        let direction = "stable";
        if (changeFromLast > 5) direction = "up";
        else if (changeFromLast < -5) direction = "down";

        trends[metric] = {
            current: currentValue,
            historical: {
                avg: avgHistorical,
                last: lastValue,
                count: historicalValues.length,
            },
            changeFromAvg: Math.round(changeFromAvg * 10) / 10,
            changeFromLast: Math.round(changeFromLast * 10) / 10,
            direction,
        };
    }

    // Generate trend summary
    const improving = Object.entries(trends).filter(([k, v]) => {
        // For CPC and CPA, down is good
        if (k === "avgCPC" || k === "avgCPA") {
            return v.direction === "down";
        }
        return v.direction === "up";
    });

    const declining = Object.entries(trends).filter(([k, v]) => {
        if (k === "avgCPC" || k === "avgCPA") {
            return v.direction === "up";
        }
        return v.direction === "down";
    });

    return {
        available: true,
        periodDays: history.length > 0 ? Math.ceil(
            (Date.now() - new Date(history[history.length - 1].date).getTime()) / (1000 * 60 * 60 * 24)
        ) : 0,
        analysisCount: history.length,
        trends,
        summary: {
            improving: improving.map(([k]) => k),
            declining: declining.map(([k]) => k),
            stable: Object.keys(trends).filter(
                k => trends[k].direction === "stable"
            ),
        },
    };
}

// ============================================================================
// FORECASTING
// ============================================================================

/**
 * Generate performance forecast based on trends
 * @param {Object} trendAnalysis - Trend analysis result
 * @param {Object} currentMetrics - Current metrics
 * @returns {Object} Forecast data
 */
function generateForecast(trendAnalysis, currentMetrics) {
    if (!trendAnalysis.available) {
        return { available: false };
    }

    const forecasts = {};
    const warnings = [];

    for (const [metric, data] of Object.entries(trendAnalysis.trends)) {
        // Simple linear projection (2 weeks = 14 days)
        const dailyChange = data.changeFromLast / 7; // Assume weekly data
        const projected2Weeks = data.current * (1 + (dailyChange * 14) / 100);
        const projected4Weeks = data.current * (1 + (dailyChange * 28) / 100);

        forecasts[metric] = {
            current: data.current,
            in2Weeks: Math.round(projected2Weeks * 100) / 100,
            in4Weeks: Math.round(projected4Weeks * 100) / 100,
            trend: data.direction,
        };

        // Generate warnings for concerning trends
        if (metric === "avgCPA" && data.direction === "up" && data.changeFromLast > 10) {
            warnings.push({
                severity: "high",
                metric: "CPA",
                message: `CPA is increasing ${data.changeFromLast}% week-over-week. At this rate, CPA may exceed acceptable limits in 2-3 weeks.`,
                recommendation: "Consider optimizing underperforming ad sets or adjusting targeting.",
            });
        }

        if (metric === "avgROAS" && data.direction === "down" && data.changeFromLast < -15) {
            warnings.push({
                severity: "high",
                metric: "ROAS",
                message: `ROAS has dropped ${Math.abs(data.changeFromLast)}%. Return on ad spend is declining rapidly.`,
                recommendation: "Review creative performance and audience targeting. Consider pausing low-ROAS campaigns.",
            });
        }

        if (metric === "avgCTR" && data.direction === "down" && data.changeFromLast < -20) {
            warnings.push({
                severity: "medium",
                metric: "CTR",
                message: `CTR has dropped ${Math.abs(data.changeFromLast)}%. This may indicate ad fatigue.`,
                recommendation: "Refresh creative assets and test new ad variations.",
            });
        }
    }

    return {
        available: true,
        forecasts,
        warnings,
        generatedAt: new Date().toISOString(),
    };
}

// ============================================================================
// EXECUTIVE SUMMARY GENERATION
// ============================================================================

/**
 * Generate executive summary in business language
 * @param {Object} params - Summary parameters
 * @returns {Object} Executive summary
 */
function generateExecutiveSummary(params) {
    const { currentMetrics, trendAnalysis, forecast, language = "ENG" } = params;
    const isLV = language === "LV";

    const lines = [];

    // Overall performance statement
    const roas = currentMetrics.avgROAS || 0;
    const spend = currentMetrics.totalSpend || 0;
    const conversions = currentMetrics.totalConversions || 0;

    if (isLV) {
        lines.push(`**Kopējais budžets:** €${spend.toLocaleString()} ar ${conversions} konversijām.`);
        lines.push(`**ROAS:** ${roas.toFixed(2)}x (katrs iztērētais eiro atgriež €${roas.toFixed(2)}).`);
    } else {
        lines.push(`**Total Spend:** $${spend.toLocaleString()} generating ${conversions} conversions.`);
        lines.push(`**ROAS:** ${roas.toFixed(2)}x (every dollar spent returns $${roas.toFixed(2)}).`);
    }

    // Trend commentary
    if (trendAnalysis.available) {
        const improving = trendAnalysis.summary.improving;
        const declining = trendAnalysis.summary.declining;

        if (improving.length > 0) {
            const readableNames = improving.map(m => formatMetricName(m, isLV)).join(", ");
            lines.push(isLV
                ? `📈 **Uzlabojas:** ${readableNames}`
                : `📈 **Improving:** ${readableNames}`
            );
        }

        if (declining.length > 0) {
            const readableNames = declining.map(m => formatMetricName(m, isLV)).join(", ");
            lines.push(isLV
                ? `📉 **Pasliktinās:** ${readableNames}`
                : `📉 **Declining:** ${readableNames}`
            );
        }
    }

    // Critical warnings
    if (forecast.available && forecast.warnings?.length > 0) {
        const highWarnings = forecast.warnings.filter(w => w.severity === "high");
        if (highWarnings.length > 0) {
            lines.push("");
            lines.push(isLV ? "### ⚠️ Kritiskas Brīdinājumi" : "### ⚠️ Critical Warnings");
            for (const warning of highWarnings) {
                lines.push(`- ${warning.message}`);
            }
        }
    }

    // Recommendations
    if (forecast.available && forecast.warnings?.length > 0) {
        lines.push("");
        lines.push(isLV ? "### 💡 Ieteikumi" : "### 💡 Recommendations");
        const recommendations = [...new Set(forecast.warnings.map(w => w.recommendation))];
        for (const rec of recommendations.slice(0, 3)) {
            lines.push(`- ${rec}`);
        }
    }

    return {
        summary: lines.join("\n"),
        metricsHighlight: {
            spend,
            conversions,
            roas,
            cpa: currentMetrics.avgCPA || 0,
        },
        trendStatus: trendAnalysis.available
            ? (trendAnalysis.summary.declining.length > trendAnalysis.summary.improving.length
                ? "declining"
                : trendAnalysis.summary.improving.length > 0
                    ? "improving"
                    : "stable")
            : "unknown",
        warningCount: forecast.warnings?.length || 0,
    };
}

function formatMetricName(metric, isLV) {
    const names = {
        totalSpend: isLV ? "Kopējais Tēriņš" : "Total Spend",
        totalConversions: isLV ? "Konversijas" : "Conversions",
        avgCTR: "CTR",
        avgCPC: "CPC",
        avgROAS: "ROAS",
        avgCPA: "CPA",
    };
    return names[metric] || metric;
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    storeAnalysisHistory,
    getHistoricalData,
    detectTrends,
    generateForecast,
    generateExecutiveSummary,
    HISTORY_CONFIG,
};
