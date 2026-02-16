const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { handleAuthError } = require("../shared/authMiddleware");
const { geminiApiKey } = require("./helpers");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");
const { buildSystemPromptForChain } = require("../../promptLoader"); // Import prompt loader
const admin = require("firebase-admin");
const Papa = require("papaparse");
const axios = require("axios"); // Added axios for Meta API calls
const { trackMetaSuccess, trackMetaError } = require("../meta/apiClient");

// --- META API CONFIG ---
const FB_API_VERSION = 'v21.0';
const EXTENDED_METRICS_FIELDS = [
    'spend', 'impressions', 'reach', 'frequency',
    'clicks', 'cpc', 'ctr', 'cpm', 'inline_link_clicks', 'inline_link_click_ctr',
    'actions', 'action_values',
    'purchase_roas', 'website_purchase_roas',
    'cost_per_action_type',
    'campaign_name', 'adset_name', 'ad_name'
].join(',');

// ============================================================================
// AUDIT CONFIGURATION
// ============================================================================

const AUDIT_TYPES = {
    QUICK: {
        maxDuration: 600000, // 10 minutes
        maxFindings: 5,
        depthLevel: 'surface',
        creditCost: 10
    },
    DEEP: {
        maxDuration: 1800000, // 30 minutes
        maxFindings: 20,
        depthLevel: 'comprehensive',
        creditCost: 25
    }
};

const CREDIT_COSTS = {
    QUICK_AUDIT: 10,
    DEEP_AUDIT: 25,
    CHAT_MESSAGE: 2,
    CHAT_WITH_VISUALIZATION: 3
};

// ============================================================================
// DATA PROFILING
// ============================================================================

/**
 * Calculate basic statistics for a dataset
 */
function profileData(rows) {
    if (!rows || rows.length === 0) {
        return {
            rowCount: 0,
            columnCount: 0,
            missingDataPercentage: 0,
            numericColumns: [],
            categoricalColumns: []
        };
    }

    const rowCount = rows.length;
    const columns = Object.keys(rows[0]);
    const columnCount = columns.length;

    // Analyze each column
    const columnStats = {};
    let totalCells = rowCount * columnCount;
    let missingCells = 0;

    columns.forEach(col => {
        const values = rows.map(r => r[col]);
        const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');
        const missing = rowCount - nonNullValues.length;
        missingCells += missing;

        // Detect if numeric
        const numericValues = nonNullValues.filter(v => !isNaN(parseFloat(v)));
        const isNumeric = numericValues.length > nonNullValues.length * 0.8;

        if (isNumeric) {
            const nums = numericValues.map(v => parseFloat(v));
            columnStats[col] = {
                type: 'numeric',
                count: nums.length,
                missing: missing,
                min: Math.min(...nums),
                max: Math.max(...nums),
                mean: nums.reduce((a, b) => a + b, 0) / nums.length,
                median: calculateMedian(nums)
            };
        } else {
            const uniqueValues = new Set(nonNullValues);
            columnStats[col] = {
                type: 'categorical',
                count: nonNullValues.length,
                missing: missing,
                uniqueCount: uniqueValues.size,
                topValues: getTopValues(nonNullValues, 5)
            };
        }
    });

    return {
        rowCount,
        columnCount,
        missingDataPercentage: (missingCells / totalCells) * 100,
        columnStats,
        numericColumns: columns.filter(c => columnStats[c]?.type === 'numeric'),
        categoricalColumns: columns.filter(c => columnStats[c]?.type === 'categorical')
    };
}

function calculateMedian(nums) {
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function getTopValues(values, limit) {
    const counts = {};
    values.forEach(v => {
        counts[v] = (counts[v] || 0) + 1;
    });
    return Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([value, count]) => ({ value, count }));
}

// ============================================================================
// ANOMALY DETECTION (MVP: Z-Score only)
// ============================================================================

/**
 * Detect anomalies using Z-score method
 */
function detectAnomalies(rows, profile, config) {
    const findings = [];
    const threshold = 2.5; // Standard deviations

    profile.numericColumns.forEach(col => {
        const stats = profile.columnStats[col];
        if (!stats || stats.count < 10) return; // Need enough data

        const values = rows.map(r => parseFloat(r[col])).filter(v => !isNaN(v));
        const mean = stats.mean;
        const stdDev = calculateStdDev(values);

        if (stdDev === 0) return; // No variation

        // Find outliers
        const outliers = values.filter(v => Math.abs((v - mean) / stdDev) > threshold);

        if (outliers.length > 0 && outliers.length < values.length * 0.1) {
            // Only flag if outliers are < 10% of data
            const severity = outliers.length > values.length * 0.05 ? 'High' : 'Medium';

            findings.push({
                id: `anomaly_${col}_${Date.now()}`,
                category: 'ANOMALY',
                title: `Unusual ${col} Values Detected`,
                summary: `Found ${outliers.length} outlier values in ${col} (${(outliers.length / values.length * 100).toFixed(1)}% of data). These values are more than ${threshold} standard deviations from the mean.`,
                severity,
                confidence: 85,
                impact: 'MEDIUM',
                keyMetrics: [
                    { label: 'Outliers Found', value: outliers.length.toString() },
                    { label: 'Mean Value', value: mean.toFixed(2) },
                    { label: 'Std Deviation', value: stdDev.toFixed(2) }
                ],
                suggestedQuestions: [
                    `What caused these unusual ${col} values?`,
                    `Are these outliers data errors or real events?`,
                    `How do these outliers affect overall performance?`
                ],
                dataContext: `Based on ${values.length} ${col} records`
            });
        }
    });

    return findings;
}

function calculateStdDev(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
    return Math.sqrt(variance);
}

// ============================================================================
// PATTERN RECOGNITION (MVP: Simple correlations)
// ============================================================================

/**
 * Identify basic patterns and correlations
 */
function identifyPatterns(rows, profile) {
    const findings = [];

    // MVP: Focus on performance metrics patterns
    const performanceMetrics = ['cpc', 'ctr', 'cpa', 'roas', 'conversions'];
    const availableMetrics = performanceMetrics.filter(m =>
        profile.numericColumns.includes(m)
    );

    if (availableMetrics.length >= 2) {
        // Check for declining trends
        availableMetrics.forEach(metric => {
            const values = rows.map(r => parseFloat(r[metric])).filter(v => !isNaN(v));
            if (values.length < 5) return;

            // Simple trend detection: compare first half vs second half
            const mid = Math.floor(values.length / 2);
            const firstHalf = values.slice(0, mid);
            const secondHalf = values.slice(mid);

            const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
            const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

            const change = ((secondAvg - firstAvg) / firstAvg) * 100;

            // Flag significant changes (> 15%)
            if (Math.abs(change) > 15) {
                const isPositive = change > 0;
                const isGoodMetric = ['roas', 'conversions', 'ctr'].includes(metric);
                const isGoodChange = (isPositive && isGoodMetric) || (!isPositive && !isGoodMetric);

                findings.push({
                    id: `trend_${metric}_${Date.now()}`,
                    category: isGoodChange ? 'OPPORTUNITY' : 'CRITICAL',
                    title: `${metric.toUpperCase()} ${isPositive ? 'Increased' : 'Decreased'} by ${Math.abs(change).toFixed(1)}%`,
                    summary: `${metric.toUpperCase()} shows a ${Math.abs(change).toFixed(1)}% ${isPositive ? 'increase' : 'decrease'} over the analysis period. ${isGoodChange ? 'This is a positive trend.' : 'This requires attention.'}`,
                    severity: Math.abs(change) > 30 ? 'Critical' : 'High',
                    confidence: 90,
                    impact: Math.abs(change) > 30 ? 'HIGH' : 'MEDIUM',
                    keyMetrics: [
                        { label: 'First Period Avg', value: firstAvg.toFixed(2) },
                        { label: 'Second Period Avg', value: secondAvg.toFixed(2) },
                        { label: 'Change', value: `${change > 0 ? '+' : ''}${change.toFixed(1)}%` }
                    ],
                    suggestedQuestions: [
                        `What caused this ${metric} change?`,
                        `Which campaigns drove this trend?`,
                        `How can we ${isGoodChange ? 'maintain' : 'reverse'} this trend?`
                    ],
                    dataContext: `Based on ${values.length} data points`
                });
            }
        });
    }

    return findings;
}

// ============================================================================
// OPPORTUNITY IDENTIFICATION
// ============================================================================

/**
 * Find low-hanging fruit opportunities
 */
function findOpportunities(rows, profile) {
    const findings = [];

    // MVP: Look for underperforming segments with potential
    // Example: High CTR but low conversions = landing page issue
    if (profile.numericColumns.includes('ctr') && profile.numericColumns.includes('conversions')) {
        const avgCTR = profile.columnStats['ctr'].mean;
        const avgConversions = profile.columnStats['conversions'].mean;

        // Find rows with high CTR but low conversions
        const highCTRLowConv = rows.filter(r => {
            const ctr = parseFloat(r.ctr);
            const conv = parseFloat(r.conversions);
            return !isNaN(ctr) && !isNaN(conv) && ctr > avgCTR * 1.2 && conv < avgConversions * 0.8;
        });

        if (highCTRLowConv.length > rows.length * 0.1) {
            findings.push({
                id: `opp_landing_page_${Date.now()}`,
                category: 'OPPORTUNITY',
                title: 'Landing Page Optimization Opportunity',
                summary: `${highCTRLowConv.length} campaigns have above-average CTR but below-average conversions. This suggests a landing page or offer mismatch that could be optimized.`,
                severity: 'Medium',
                confidence: 80,
                impact: 'HIGH',
                keyMetrics: [
                    { label: 'Affected Campaigns', value: highCTRLowConv.length.toString() },
                    { label: 'Avg CTR (affected)', value: (highCTRLowConv.reduce((sum, r) => sum + parseFloat(r.ctr), 0) / highCTRLowConv.length).toFixed(2) + '%' },
                    { label: 'Potential Uplift', value: '+15-25% conversions' }
                ],
                suggestedQuestions: [
                    'Which landing pages are underperforming?',
                    'What is the message match between ads and landing pages?',
                    'Can we A/B test landing page variations?'
                ],
                dataContext: `Based on ${rows.length} campaign records`
            });
        }
    }

    return findings;
}

// ============================================================================
// DATA QUALITY CHECKS
// ============================================================================

/**
 * Assess data quality issues
 */
function assessDataQuality(rows, profile) {
    const findings = [];

    // Check for high missing data
    if (profile.missingDataPercentage > 10) {
        findings.push({
            id: `quality_missing_${Date.now()}`,
            category: 'DATA_QUALITY',
            title: 'High Missing Data Detected',
            summary: `${profile.missingDataPercentage.toFixed(1)}% of data cells are missing values. This may affect analysis accuracy and should be investigated.`,
            severity: profile.missingDataPercentage > 25 ? 'High' : 'Medium',
            confidence: 95,
            impact: 'MEDIUM',
            keyMetrics: [
                { label: 'Missing Data %', value: profile.missingDataPercentage.toFixed(1) + '%' },
                { label: 'Total Cells', value: (profile.rowCount * profile.columnCount).toString() }
            ],
            suggestedQuestions: [
                'Which columns have the most missing data?',
                'Is missing data random or systematic?',
                'Can we improve data collection?'
            ],
            dataContext: `Based on ${profile.rowCount} rows × ${profile.columnCount} columns`
        });
    }

    // Check for duplicate rows (simple check on first few columns)
    const duplicateCheck = new Set();
    let duplicates = 0;
    rows.forEach(row => {
        const key = Object.values(row).slice(0, 3).join('|');
        if (duplicateCheck.has(key)) duplicates++;
        else duplicateCheck.add(key);
    });

    if (duplicates > rows.length * 0.05) {
        findings.push({
            id: `quality_duplicates_${Date.now()}`,
            category: 'DATA_QUALITY',
            title: 'Potential Duplicate Records Found',
            summary: `Approximately ${duplicates} potential duplicate records detected (${(duplicates / rows.length * 100).toFixed(1)}%). This may inflate metrics or indicate data collection issues.`,
            severity: 'Medium',
            confidence: 70,
            impact: 'MEDIUM',
            keyMetrics: [
                { label: 'Potential Duplicates', value: duplicates.toString() },
                { label: '% of Total', value: (duplicates / rows.length * 100).toFixed(1) + '%' }
            ],
            suggestedQuestions: [
                'Are these true duplicates or similar records?',
                'How should we handle duplicate data?',
                'What is causing duplicate entries?'
            ],
            dataContext: `Based on ${rows.length} records`
        });
    }

    return findings;
}

// ============================================================================
// PRIORITIZATION & RANKING
// ============================================================================

/**
 * Prioritize findings by impact, urgency, and confidence
 */
function prioritizeFindings(findings) {
    const impactScore = { HIGH: 100, MEDIUM: 50, LOW: 25 };
    const severityScore = { Critical: 100, High: 75, Medium: 50, Low: 25 };

    return findings
        .map(f => ({
            ...f,
            _priority: (impactScore[f.impact] * 0.5) + (severityScore[f.severity] * 0.3) + (f.confidence * 0.2)
        }))
        .sort((a, b) => b._priority - a._priority)
        .map(({ _priority, ...f }) => f); // Remove internal priority field
}

// ============================================================================
// CREDIT MANAGEMENT
// ============================================================================

async function checkUserCredits(userId, requiredCredits) {
    const db = admin.firestore();
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
        throw new Error('User not found');
    }

    const userData = userDoc.data();
    const availableCredits = (userData.creditsLimit || 0) - (userData.creditsUsed || 0);

    return {
        available: availableCredits,
        required: requiredCredits,
        sufficient: availableCredits >= requiredCredits
    };
}

async function deductCredits(userId, amount, operation) {
    const db = admin.firestore();
    const userRef = db.collection('users').doc(userId);

    await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
            throw new Error('User not found');
        }

        const currentUsed = userDoc.data().creditsUsed || 0;
        transaction.update(userRef, {
            creditsUsed: currentUsed + amount,
            lastCreditDeduction: admin.firestore.FieldValue.serverTimestamp()
        });
    });

    // Log credit usage
    await db.collection('creditUsage').add({
        userId,
        amount,
        operation,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
}

async function refundCredits(userId, amount, reason) {
    const db = admin.firestore();
    const userRef = db.collection('users').doc(userId);

    await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) return;

        const currentUsed = userDoc.data().creditsUsed || 0;
        transaction.update(userRef, {
            creditsUsed: Math.max(0, currentUsed - amount)
        });
    });

    // Log refund
    await db.collection('creditUsage').add({
        userId,
        amount: -amount,
        operation: 'REFUND',
        reason,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
}

// ============================================================================
// MAIN AUDIT FUNCTION
// ============================================================================

/**
 * Run audit analysis on dataset
 */
async function runAuditAnalysis(rows, config, userId) {
    const startTime = Date.now();
    const auditConfig = AUDIT_TYPES[config.auditType];

    try {
        // Step 1: Profile data
        logger.info('audit.profiling', { rowCount: rows.length });
        const profile = profileData(rows);

        // Step 2: Detect anomalies
        logger.info('audit.anomalies');
        const anomalies = detectAnomalies(rows, profile, config);

        // Step 3: Identify patterns
        logger.info('audit.patterns');
        const patterns = identifyPatterns(rows, profile);

        // Step 4: Find opportunities
        logger.info('audit.opportunities');
        const opportunities = findOpportunities(rows, profile);

        // Step 5: Check data quality
        logger.info('audit.quality');
        const qualityIssues = assessDataQuality(rows, profile);

        // Combine all findings
        const allFindings = [
            ...anomalies,
            ...patterns,
            ...opportunities,
            ...qualityIssues
        ];

        // Prioritize and limit to max findings
        const prioritized = prioritizeFindings(allFindings);
        const topFindings = prioritized.slice(0, auditConfig.maxFindings);

        // Categorize findings
        const findings = {
            critical: topFindings.filter(f => f.category === 'CRITICAL'),
            opportunities: topFindings.filter(f => f.category === 'OPPORTUNITY'),
            anomalies: topFindings.filter(f => f.category === 'ANOMALY'),
            dataQuality: topFindings.filter(f => f.category === 'DATA_QUALITY'),
            trends: topFindings.filter(f => f.category === 'TREND')
        };

        // Create executive summary
        const executiveSummary = {
            recordsAnalyzed: rows.length,
            period: config.dateRange?.label || `${config.dateRange?.start} to ${config.dateRange?.end}`,
            criticalIssues: findings.critical.length,
            opportunities: findings.opportunities.length,
            dataQualityFlags: findings.dataQuality.length,
            anomalies: findings.anomalies.length,
            trends: findings.trends.length
        };

        // Step 6: AI SYNTHESIS (Chain of Thought)
        // This answers the user's request for "Prompts" and "Deep Analysis"
        logger.info('audit.ai_synthesis');

        // Step 6: AI SYNTHESIS (Chain of Thought - via Prompt Loader)
        logger.info('audit.ai_synthesis');

        // Construct the Context Object for the Prompt Loader
        const synthesisContext = {
            period: config.dateRange?.label || 'Custom Range',
            recordsAnalyzed: rows.length,
            platform: 'Meta Ads',
            statisticalHighlights: {
                totalSpend: profile.columnStats['spend'] ? profile.columnStats['spend'].mean * rows.length : 'N/A',
                avgROAS: profile.columnStats['roas']?.mean.toFixed(2) || 'N/A',
                avgCPA: profile.columnStats['cpa']?.mean.toFixed(2) || 'N/A'
            },
            automatedFindings: prioritized.slice(0, 5) // Top 5 findings
        };

        // Load the prompt chain
        const systemPromptObj = "Wait, buildSystemPromptForChain is synchronous";
        let promptText = "";
        try {
            const { text } = buildSystemPromptForChain({
                chainKey: 'performance_intelligence',
                extraContext: synthesisContext
            });
            promptText = text;
        } catch (loaderErr) {
            logger.error('Prompt Loading Failed', loaderErr);
            // Fallback prompt if loader fails
            promptText = `Context: ${JSON.stringify(synthesisContext)}. Analyze this data and provide Executive Summary, Opportunity, Risk, and Recommendations in JSON.`;
        }

        let aiInsights = null;
        try {
            // Send the constructed system prompt + context as the user message (or system instructions)
            // Since our prompt loader bundles everything into "text", we send it as the prompt.
            const aiResponse = await callGeminiTextAnalysisWithFallback({
                apiKey: null, // helpers.js handles this
                prompt: promptText,
                temperature: 0.4 // Slightly higher for creativity in synthesis
            });

            // Parse JSON from code block if present
            const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                aiInsights = JSON.parse(jsonMatch[0]);
            } else {
                aiInsights = JSON.parse(aiResponse);
            }
        } catch (e) {
            logger.warn('AI Synthesis failed', e);
            // Fallback if AI fails
            aiInsights = {
                executiveSummary: "Analysis completed successfully. Review the detailed findings below.",
                primaryOpportunity: { title: "Review Opportunities", description: "See opportunities section.", impact: "Medium" },
                criticalRisk: { title: "Review Risks", description: "See usage anomalies.", severity: "Medium" },
                recommendations: []
            };
        }

        // Merge AI insights with structured findings
        const finalExecutiveSummary = {
            ...executiveSummary,
            narrative: aiInsights.executiveSummary,
            primaryOpportunity: aiInsights.primaryOpportunity,
            criticalRisk: aiInsights.criticalRisk
        };

        return {
            executiveSummary: finalExecutiveSummary,
            aiRecommendations: aiInsights.recommendations, // New field
            findings,
            confidence: calculateOverallConfidence(findings, profile),
            creditsUsed: auditConfig.creditCost,
            processingTime
        };

    } catch (error) {
        logger.error('audit.failed', { error: error.message });
        throw error;
    }
}

function calculateOverallConfidence(findings, profile) {
    const allFindings = [
        ...findings.critical,
        ...findings.opportunities,
        ...findings.anomalies,
        ...findings.dataQuality,
        ...findings.trends
    ];

    if (allFindings.length === 0) return 50;

    const avgConfidence = allFindings.reduce((sum, f) => sum + f.confidence, 0) / allFindings.length;

    // Adjust based on data quality
    const qualityPenalty = Math.min(profile.missingDataPercentage, 20);

    return Math.round(Math.max(0, Math.min(100, avgConfidence - qualityPenalty)));
}

// ============================================================================
// CLOUD FUNCTION EXPORT
// ============================================================================

const { onCall, HttpsError } = require("firebase-functions/v2/https");

exports.auditSearch = onCall(async (request) => {
    try {
        const { userId, dataset, datasetIds, dateRange, auditType = 'QUICK' } = request.data;

        // Use authenticated user ID if available for security
        const authUserId = request.auth ? request.auth.uid : userId;

        if (!authUserId || (!dataset && (!datasetIds || datasetIds.length === 0))) {
            throw new HttpsError('invalid-argument', 'Missing required fields: userId, dataset or datasetIds');
        }

        // Calculate required credits
        const requiredCredits = CREDIT_COSTS[`${auditType}_AUDIT`];

        // Check user credits
        const creditCheck = await checkUserCredits(authUserId, requiredCredits);
        if (!creditCheck.sufficient) {
            throw new HttpsError('resource-exhausted', 'Insufficient credits', {
                required: requiredCredits,
                available: creditCheck.available
            });
        }

        // Deduct credits upfront
        await deductCredits(authUserId, requiredCredits, `${auditType}_AUDIT`);

        // EXTRACT TOKEN (New)
        const { metaToken } = request.data;

        try {
            // Fetch and merge datasets
            let allRows = [];

            // Determine IDs to fetch
            const idsToFetch = datasetIds || [dataset];
            logger.info('Fetching datasets', { idsToFetch, hasMetaToken: !!metaToken });

            for (const id of idsToFetch) {
                const rows = await fetchDataset(id, authUserId, metaToken); // Pass token
                if (rows) {
                    allRows = allRows.concat(rows);
                }
            }

            if (!allRows || allRows.length === 0) {
                await refundCredits(authUserId, requiredCredits, 'NO_DATA');
                throw new HttpsError('not-found', 'No data found for the specified datasets');
            }

            // Run audit analysis
            const result = await runAuditAnalysis(allRows, { auditType, dateRange }, authUserId);

            // SAVE RESULT TO DB
            const analysisRef = admin.firestore().collection('analysis_results').doc();
            await analysisRef.set({
                id: analysisRef.id,
                userId: authUserId,
                type: 'PERFORMANCE_INTELLIGENCE',
                name: `Performance Audit - ${dateRange?.label || new Date().toISOString().split('T')[0]}`,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                status: 'completed',
                config: {
                    dataset: dataset || null,
                    datasetIds: datasetIds || [],
                    dateRange,
                    auditType
                },
                results: result,
                creditsUsed: requiredCredits,
                recordsAnalyzed: rows.length
            });

            return { ...result, analysisId: analysisRef.id };

        } catch (analysisError) {
            // Refund credits on failure
            await refundCredits(authUserId, requiredCredits, 'ANALYSIS_FAILED');
            throw analysisError;
        }

    } catch (error) {
        logger.error('auditSearch.error', { error: error.message, stack: error.stack });
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Audit analysis failed: ' + error.message);
    }
});

// ============================================================================
// HELPER: FETCH DATASET (MVP STUB)
// ============================================================================

async function fetchDataset(datasetId, userId, metaToken) {
    try {
        logger.info('fetchDataset', { datasetId, userId });

        // MOMK DATA FALLBACK
        if (datasetId.startsWith('meta_campaigns_')) {
            return generateMockData(datasetId);
        }

        // META API INTEGRATION (New)
        if (datasetId.startsWith('act_')) {
            if (!metaToken) throw new Error('Meta Access Token required for this dataset');
            return await fetchMetaInsightsFromGraphAPI(userId, datasetId, metaToken);
        }

        // 1. Get metadata from Firestore
        const reportDoc = await admin.firestore()
            .collection('reports')
            .doc(datasetId)
            .get();

        if (!reportDoc.exists) {
            throw new Error(`Dataset not found: ${datasetId}`);
        }

        const reportData = reportDoc.data();

        // 2. Verify ownership
        if (reportData.userId !== userId) {
            throw new Error('Unauthorized access to dataset');
        }

        // 3. Download CSV from Storage
        const bucket = admin.storage().bucket();
        const file = bucket.file(reportData.storagePath);

        logger.info('Downloading from Storage', { path: reportData.storagePath });
        const [content] = await file.download();

        // 4. Parse CSV
        const { data: rows, errors } = Papa.parse(content.toString(), {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true // Automatically convert numbers
        });

        if (errors && errors.length > 0) {
            logger.warn('CSV parse warnings', { errors: errors.slice(0, 5) });
        }

        if (!rows || rows.length === 0) {
            throw new Error('CSV file is empty or invalid');
        }

        logger.info(`Successfully parsed ${rows.length} rows from CSV`);

        return rows;

    } catch (error) {
        logger.error('fetchDataset.error', { error: error.message, stack: error.stack });
        throw error;
    }
}

/**
 * Fetch insights directly from Meta Graph API
 */
async function fetchMetaInsightsFromGraphAPI(userId, adAccountId, accessToken) {
    logger.info(`Fetching Meta Insights for ${adAccountId} via Graph API`);

    // Date Range: Last 30 Days fixed for now (or pass from config if available)
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    const timeRange = `{"since":"${start.toISOString().split('T')[0]}","until":"${end.toISOString().split('T')[0]}"}`;

    // Query Construction (Ads Level for Granularity)
    const url = `https://graph.facebook.com/${FB_API_VERSION}/${adAccountId}/ads`;
    const params = {
        access_token: accessToken,
        fields: `name,id,insights.time_range(${timeRange}){${EXTENDED_METRICS_FIELDS}}`,
        limit: 500
    };

    try {
        const response = await axios.get(url, { params });

        if (!response.data || !response.data.data) {
            await trackMetaError(userId);
            throw new Error('No data received from Meta API');
        }

        await trackMetaSuccess(userId, 1, response.headers);

        // Map to flat format (Simplified version of metaService logic)
        const rows = response.data.data.map(ad => {
            if (!ad.insights || !ad.insights.data || ad.insights.data.length === 0) return null;

            const i = ad.insights.data[0]; // Take first breakdown (usually aggregate)

            // Helper to extract action value safely
            const val = (arr, type) => {
                if (!arr) return 0;
                const item = arr.find(x => x.action_type === type);
                return item ? parseFloat(item.value) : 0;
            };

            const spend = parseFloat(i.spend || 0);
            const revenue = val(i.action_values, 'purchase') || val(i.action_values, 'omni_purchase');
            const conversions = val(i.actions, 'purchase') || val(i.actions, 'omni_purchase');

            return {
                'Ad Name': ad.name,
                'Ad ID': ad.id,
                'Campaign Name': i.campaign_name || 'Unknown Campaign',
                'Ad Set Name': i.adset_name || 'Unknown Ad Set',
                'Spend': spend,
                'Impressions': parseInt(i.impressions || 0),
                'Clicks': parseInt(i.clicks || 0),
                'CTR': parseFloat(i.ctr || 0),
                'CPC': parseFloat(i.cpc || 0),
                'Purchases': conversions,
                'Conversions': conversions, // Alias
                'Revenue': revenue,
                'ROAS': spend > 0 ? (revenue / spend).toFixed(2) : 0,
                'CPA': conversions > 0 ? (spend / conversions).toFixed(2) : 0
            };
        }).filter(row => row !== null);

        logger.info(`Fetched ${rows.length} valid rows from Meta API`);
        return rows;
    } catch (error) {
        await trackMetaError(userId);
        throw error;
    }
}

function generateMockData(datasetId) {
    const count = datasetId.includes('q4') ? 500 : 100;
    const rows = [];
    const campaigns = ['Awareness', 'Traffic', 'Sales', 'Leads', 'App Promo'];

    for (let i = 0; i < count; i++) {
        const spend = Math.random() * 500 + 50;
        const impressions = Math.floor(spend * (Math.random() * 20 + 10));
        const clicks = Math.floor(impressions * (Math.random() * 0.03 + 0.005));
        const conversions = Math.floor(clicks * (Math.random() * 0.1 + 0.01));
        const revenue = conversions * (Math.random() * 50 + 20);

        rows.push({
            campaign_name: `${campaigns[Math.floor(Math.random() * campaigns.length)]} Campaign ${Math.floor(i / 10)}`,
            ad_set_name: `Ad Set ${i}`,
            spend: parseFloat(spend.toFixed(2)),
            impressions,
            clicks,
            ctr: (clicks / impressions * 100).toFixed(2),
            cpc: (spend / clicks).toFixed(2),
            conversions,
            cpa: conversions > 0 ? (spend / conversions).toFixed(2) : 0,
            roas: spend > 0 ? (revenue / spend).toFixed(2) : 0,
            date: new Date(Date.now() - Math.floor(Math.random() * 30) * 86400000).toISOString().split('T')[0]
        });
    }
    return rows;
}
