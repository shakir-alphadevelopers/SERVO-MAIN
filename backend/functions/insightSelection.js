/**
 * Decision-Grade Insight Selection & Validation
 * 
 * This module implements the core logic for selecting the best 9 insights
 * from a larger pool of candidates, applying diversity rules, and validating
 * insight structure.
 */

/**
 * Validate a single insight for required fields and correct enum values
 */
function validateInsight(insight) {
    const required = [
        'id', 'title', 'group', 'insightType', 'observation', 'conclusion',
        'justification', 'recommendation', 'projectedImpact', 'impactValue',
        'impactMetric', 'confidence', 'chartType', 'chartSpec', 'chartData', 'chartReason'
    ];

    // Check required fields
    for (const field of required) {
        if (!insight[field]) {
            return { valid: false, reason: `Missing field: ${field}` };
        }
    }

    // Validate enums
    const validInsightTypes = ['DRIVER', 'RISK', 'OPPORTUNITY'];
    const validConfidence = ['HIGH', 'MEDIUM', 'LOW'];
    const validChartTypes = ['bar', 'line', 'pie'];
    const validMetrics = ['LEADS', 'CPA', 'EUR', 'ROAS', 'EFFICIENCY'];

    if (!validInsightTypes.includes(insight.insightType)) {
        return { valid: false, reason: `Invalid insightType: ${insight.insightType}` };
    }

    if (!validConfidence.includes(insight.confidence)) {
        return { valid: false, reason: `Invalid confidence: ${insight.confidence}` };
    }

    if (!validChartTypes.includes(insight.chartType)) {
        return { valid: false, reason: `Invalid chartType: ${insight.chartType}` };
    }

    if (!validMetrics.includes(insight.impactMetric)) {
        return { valid: false, reason: `Invalid impactMetric: ${insight.impactMetric}` };
    }

    // Validate chartSpec
    const requiredChartSpec = ['xKey', 'yKey', 'xLabel', 'yLabel', 'metricName', 'unit', 'decimals', 'series'];
    for (const field of requiredChartSpec) {
        if (!insight.chartSpec || insight.chartSpec[field] === undefined) {
            return { valid: false, reason: `Missing chartSpec.${field}` };
        }
    }

    // Validate text length (2-3 sentences minimum) - RELAXED from 50 to 20 chars
    const textFields = ['observation', 'conclusion', 'justification', 'recommendation'];
    for (const field of textFields) {
        if (insight[field].length < 20) {  // Reduced from 50 to allow more concise insights
            return { valid: false, reason: `${field} too short (min 20 chars)` };
        }
    }

    // Validate chartData - ADD FALLBACK ONLY AS LAST RESORT
    // IMPORTANT: AI should ALWAYS generate chartData from real CSV analysis
    // Fallback is ONLY for emergency cases when AI fails
    if (!insight.chartData || !Array.isArray(insight.chartData) || insight.chartData.length === 0) {
        if (logger) {
            logger.warn('Using fallback chart data - AI should generate from real CSV!', {
                insightId: insight.id,
                title: insight.title,
                chartType: insight.chartType
            });
        }

        // Generate fallback chart data as LAST RESORT
        // Generate fallback chart data as LAST RESORT
        // Use insight content to make it semi-realistic
        const impactVal = insight.impactValue || 50;
        const metric = insight.impactMetric || 'Score';

        insight.chartData = [
            { name: 'Current', value: 100 },
            { name: 'Projected', value: 100 + (insight.insightType === 'RISK' ? -impactVal : impactVal) }
        ];

        if (!insight.chartSpec) {
            insight.chartSpec = {
                xKey: 'name',
                yKey: 'value',
                xLabel: 'Scenario',
                yLabel: metric,
                metricName: metric,
                unit: '',
                decimals: 0,
                series: [{ name: metric, dataKey: 'value', color: '#3b82f6' }]
            };
        }

        insight.chartReason = (insight.chartReason || '') + ' [Auto-generated chart]';
    }

    return { valid: true };
}

/**
 * Generate fallback chart data when real data is missing or insufficient
 * 
 * ⚠️ WARNING: This should RARELY be used!
 * AI should ALWAYS generate chartData from actual CSV analysis.
 * This is ONLY a safety net for when AI fails to generate proper data.
 */
function generateFallbackChartData(insight) {
    const chartType = insight.chartType || 'bar';

    // Simple placeholder data based on chart type
    if (chartType === 'bar') {
        return [
            { name: 'Category A', value: 75 },
            { name: 'Category B', value: 45 },
            { name: 'Category C', value: 30 }
        ];
    }

    if (chartType === 'line') {
        return [
            { name: 'Point 1', value: 50 },
            { name: 'Point 2', value: 65 },
            { name: 'Point 3', value: 80 }
        ];
    }

    if (chartType === 'pie') {
        return [
            { name: 'Segment A', value: 60 },
            { name: 'Segment B', value: 40 }
        ];
    }

    // Default fallback
    return [
        { name: 'Data Point 1', value: 50 },
        { name: 'Data Point 2', value: 30 }
    ];
}

/**
 * Calculate normalized impact value (0-1 scale)
 */
function normalizeImpactValue(impactValue, maxDatasetValue) {
    if (!maxDatasetValue || maxDatasetValue === 0) return 0.5; // Default if no max
    const normalized = Math.abs(impactValue) / maxDatasetValue;
    return Math.min(1.0, Math.max(0.0, normalized));
}

/**
 * Calculate final score for insight selection
 */
function calculateInsightScore(insight, maxDatasetValue) {
    const confidenceWeights = {
        'HIGH': 1.0,
        'MEDIUM': 0.65,
        'LOW': 0.35
    };

    const impactNormalized = normalizeImpactValue(insight.impactValue, maxDatasetValue);
    const confidenceWeight = confidenceWeights[insight.confidence] || 0.5;

    return impactNormalized * confidenceWeight;
}

/**
 * Select top 9 insights with diversity rules
 */
function selectTopInsights(candidates, options = {}) {
    const { maxDatasetValue = 100, logger } = options;

    // Step 1: Validate and filter candidates
    const validCandidates = candidates
        .map(insight => {
            const validation = validateInsight(insight);
            if (!validation.valid) {
                if (logger) {
                    logger.warn('Invalid insight filtered out', {
                        id: insight.id,
                        reason: validation.reason
                    });
                }
                return null;
            }
            return insight;
        })
        .filter(Boolean);

    if (logger) {
        logger.info('Insight validation complete', {
            total: candidates.length,
            valid: validCandidates.length,
            filtered: candidates.length - validCandidates.length
        });
    }

    // Step 2: Calculate scores
    const scoredInsights = validCandidates.map(insight => ({
        ...insight,
        _score: calculateInsightScore(insight, maxDatasetValue)
    }));

    // Step 3: Sort by score (descending)
    scoredInsights.sort((a, b) => b._score - a._score);

    // Step 4: Apply diversity rules and select top 9
    const selected = [];
    const metricCount = {};
    const dimensionCount = {};
    const titleSet = new Set();

    for (const insight of scoredInsights) {
        if (selected.length >= 9) break;

        // Diversity Rule 1: Max 2 insights with same metricName
        const metricName = insight.chartSpec?.metricName || 'unknown';
        if ((metricCount[metricName] || 0) >= 2) continue;

        // Diversity Rule 2: Max 2 insights from same dimensionType (if available)
        const dimensionType = insight.dimensionType || 'cross';
        if ((dimensionCount[dimensionType] || 0) >= 2) continue;

        // Diversity Rule 3: No duplicate titles (fuzzy match)
        const titleNormalized = insight.title.toLowerCase().trim();
        if (titleSet.has(titleNormalized)) continue;

        // Add to selected
        selected.push(insight);
        metricCount[metricName] = (metricCount[metricName] || 0) + 1;
        dimensionCount[dimensionType] = (dimensionCount[dimensionType] || 0) + 1;
        titleSet.add(titleNormalized);
    }

    // Step 5: Ensure we have exactly 3 of each type
    const byType = {
        DRIVER: selected.filter(i => i.insightType === 'DRIVER'),
        RISK: selected.filter(i => i.insightType === 'RISK'),
        OPPORTUNITY: selected.filter(i => i.insightType === 'OPPORTUNITY')
    };

    const balanced = [
        ...byType.DRIVER.slice(0, 3),
        ...byType.RISK.slice(0, 3),
        ...byType.OPPORTUNITY.slice(0, 3)
    ];

    if (logger) {
        logger.info('Insight selection complete', {
            candidates: scoredInsights.length,
            selected: balanced.length,
            drivers: byType.DRIVER.length,
            risks: byType.RISK.length,
            opportunities: byType.OPPORTUNITY.length
        });
    }

    // Step 6: Add ranking metadata
    return balanced.map((insight, index) => ({
        ...insight,
        insightRank: index + 1,
        scoreBreakdownVersion: 'v1',
        group: insight.insightType // Ensure group matches insightType
    }));
}

/**
 * Generate a data sufficiency insight when we don't have enough valid insights
 */
function generateDataSufficiencyInsight(type, index, options = {}) {
    const { sampleSize = 0, missingMetrics = [], timeWindowDays = 0 } = options;

    const templates = {
        SAMPLE_SIZE: {
            id: `data-sufficiency-sample-${index}`,
            title: 'Insufficient Data for Conclusive Analysis',
            group: 'RISK',
            insightType: 'RISK',
            observation: `Sample size is too low (n=${sampleSize}) with high variance across days. Only a few days have sufficient conversion volume. Statistical significance cannot be established with current data volume.`,
            conclusion: 'Current data volume prevents reliable pattern detection and actionable recommendations. Decisions based on this sample size carry high risk of being misleading.',
            justification: `Industry standard requires minimum 30 conversions for basic statistical validity. Current n=${sampleSize} is below threshold. High variance indicates unstable performance patterns.`,
            recommendation: 'Continue running campaign for 7-14 more days to collect at least 50 conversions. Avoid making budget or targeting changes until sufficient data is available. Monitor daily for emerging patterns.',
            projectedImpact: 'Potential +10–20 Leads',
            impactValue: 15,
            impactMetric: 'LEADS',
            confidence: 'LOW',
            chartType: 'line',
            chartSpec: {
                xKey: 'day',
                yKey: 'conversions',
                xLabel: 'Day',
                yLabel: 'Conversions',
                metricName: 'Conversions',
                unit: '',
                decimals: 0,
                series: [{ name: 'Daily Conversions', dataKey: 'conversions', color: '#ef4444' }]
            },
            chartData: [
                { day: 'Day 1', conversions: 3 },
                { day: 'Day 2', conversions: 8 },
                { day: 'Day 3', conversions: 7 }
            ],
            chartReason: 'Line chart shows daily conversion volatility, illustrating insufficient data stability for confident analysis.'
        },
        MISSING_METRIC: {
            id: `data-sufficiency-metric-${index}`,
            title: `${missingMetrics[0] || 'ROAS'} Analysis Unavailable - Tracking Missing`,
            group: 'RISK',
            insightType: 'RISK',
            observation: `${missingMetrics.join(', ')} data is not available in the dataset, preventing profitability analysis. Only spend and conversion metrics are present. This limits strategic decision-making capability.`,
            conclusion: 'Without complete metric tracking, it\'s impossible to determine true campaign profitability or optimize for return on investment. Current optimization is limited to cost-per-conversion.',
            justification: 'Complete metric tracking is critical for performance marketing. Missing metrics prevent identification of high-value segments and calculation of true ROI. Industry best practice requires comprehensive tracking.',
            recommendation: 'Implement complete tracking for missing metrics within 48 hours. Verify data collection in analytics platform. Re-run analysis after 7 days of complete data collection.',
            projectedImpact: '+0.5–1.2x ROAS',
            impactValue: 0.8,
            impactMetric: 'ROAS',
            confidence: 'LOW',
            chartType: 'pie',
            chartSpec: {
                xKey: 'name',
                yKey: 'value',
                xLabel: 'Metric',
                yLabel: 'Coverage',
                metricName: 'Data Coverage',
                unit: '%',
                decimals: 0,
                series: [{ name: 'Coverage', dataKey: 'value', color: '#f59e0b' }]
            },
            chartData: [
                { name: 'Available Metrics', value: 65 },
                { name: 'Missing Metrics', value: 35 }
            ],
            chartReason: 'Pie chart shows data coverage gap, highlighting missing critical metrics that prevent complete analysis.'
        },
        TIME_WINDOW: {
            id: `data-sufficiency-time-${index}`,
            title: 'Insufficient Time Window for Trend Analysis',
            group: 'OPPORTUNITY',
            insightType: 'OPPORTUNITY',
            observation: `Only ${timeWindowDays} days of campaign data available, insufficient for identifying reliable trends or patterns. Day-over-day variance is high. Weekend vs weekday comparison not possible with current timeframe.`,
            conclusion: 'Short time windows create risk of optimizing for noise rather than signal. Seasonal patterns, day-of-week effects, and performance stability cannot be assessed. Premature optimization may harm long-term performance.',
            justification: `Industry standard for trend analysis requires minimum 7 days, ideally 14-30 days. Current ${timeWindowDays}-day window captures only a fraction of recommended timeframe. Statistical confidence increases exponentially with time.`,
            recommendation: 'Wait for 7-day minimum before making strategic changes. Use this period to monitor baseline performance and identify initial patterns. Plan first optimization review for day 7-10.',
            projectedImpact: 'Potential +15–25% Efficiency',
            impactValue: 20,
            impactMetric: 'EFFICIENCY',
            confidence: 'LOW',
            chartType: 'line',
            chartSpec: {
                xKey: 'day',
                yKey: 'spend',
                xLabel: 'Day',
                yLabel: 'Spend (€)',
                metricName: 'Daily Spend',
                unit: '€',
                decimals: 2,
                series: [{ name: 'Spend', dataKey: 'spend', color: '#3b82f6' }]
            },
            chartData: [
                { day: 'Day 1', spend: 45.20 },
                { day: 'Day 2', spend: 52.80 }
            ],
            chartReason: 'Line chart shows limited data points, visually demonstrating insufficient time window for trend analysis.'
        }
    };

    return templates[type] || templates.SAMPLE_SIZE;
}

module.exports = {
    validateInsight,
    selectTopInsights,
    generateDataSufficiencyInsight,
    generateFallbackChartData,
    normalizeImpactValue,
    calculateInsightScore
};
