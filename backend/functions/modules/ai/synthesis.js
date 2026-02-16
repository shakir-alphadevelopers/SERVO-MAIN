const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { setCors, readInput } = require("../shared/cors");
const { handleAuthError, verifyAuth } = require("../shared/authMiddleware");
const { geminiApiKey, safeParseJson, ANALYSIS_SCHEMA } = require("./helpers");
const { callGeminiTextAnalysisWithFallback, repairJsonWithGemini, callGeminiWithSearch } = require("./gemini");
const { getCachedBenchmarks, cacheBenchmarks, getFallbackBenchmarks } = require('./benchmarks');
const {
    learnFromAnalysis,
    getAnalysisContext,
    buildEnhancedContext: buildLearningContext,
    LEARNING_THRESHOLDS
} = require('./memoryService');
const NodeCache = require('node-cache');
const crypto = require('crypto');

const synthesisCache = new NodeCache({ stdTTL: 1800 }); // 30min cache for results

/**
 * Helper function to create standardized error responses
 * @param {Object} res - Express response object
 * @param {number} statusCode - HTTP status code
 * @param {string} errorCode - Application error code
 * @param {string} message - Error message
 * @returns {Object} Response object
 */
function createErrorResponse(res, statusCode, errorCode, message) {
    return res.status(statusCode).json({
        error: true,
        code: errorCode,
        message: message,
        timestamp: new Date().toISOString()
    });
}


// ============================================================================
// ADVANCED QUALITY ASSESSMENT
// ============================================================================

/**
 * Multi-dimensional report quality scoring
 * Returns score 0-100 with detailed breakdown
 */
function assessReportQuality(report) {
    let score = 0;
    const issues = [];
    const strengths = [];
    const breakdown = {
        content_depth: 0,
        data_validity: 0,
        insight_quality: 0,
        completeness: 0
    };

    // 1. CONTENT DEPTH (30 points)
    const headline = report.executive_verdict?.headline || "";
    const summary = report.executive_verdict?.summary || "";

    if (headline.length > 20 && !/generic|analysis|complete/i.test(headline)) {
        breakdown.content_depth += 10;
        strengths.push("Specific headline");
    } else if (headline.length > 10) {
        breakdown.content_depth += 5;
    } else {
        issues.push("Weak headline");
    }

    if (summary.length > 100) {
        breakdown.content_depth += 10;
        if (summary.split(/[.!?]/).length >= 3) {
            breakdown.content_depth += 10;
            strengths.push("Detailed summary");
        }
    } else {
        issues.push("Insufficient summary");
    }

    // 2. DATA VALIDITY (25 points)
    // ✅ FIX: Handle missing integrated_score (fall back to overallScore or default 50)
    const scoreValue = report.integrated_score ?? report.overallScore ?? 50;
    if (scoreValue >= 0 && scoreValue <= 100) {
        breakdown.data_validity += 15;

        // Check if score aligns with insights
        const insights = report.deepInsights || [];
        const avgInsightSentiment = insights.reduce((sum, i) => {
            if (i.insightType === 'DRIVER') return sum + 1;
            if (i.insightType === 'RISK') return sum - 1;
            return sum;
        }, 0) / Math.max(insights.length, 1);

        const scoreAlignment = scoreValue > 70 ? avgInsightSentiment > 0 : avgInsightSentiment < 0;
        if (scoreAlignment) {
            breakdown.data_validity += 10;
            strengths.push("Score-insight alignment");
        } else {
            issues.push("Score-insight mismatch");
        }
    } else {
        issues.push("Invalid score");
    }

    // 3. INSIGHT QUALITY (30 points)
    const insights = report.deepInsights || report.strategic_grid || [];

    if (insights.length >= 5) {
        breakdown.insight_quality += 10;
    } else if (insights.length >= 3) {
        breakdown.insight_quality += 5;
    } else {
        issues.push(`Only ${insights.length} insights`);
    }

    const detailedInsights = insights.filter(i =>
        (i.observation?.length || 0) > 50 &&
        (i.conclusion?.length || 0) > 30 &&
        (i.recommendation?.length || 0) > 30
    );

    if (detailedInsights.length >= 3) {
        breakdown.insight_quality += 15;
        strengths.push("Deep insights");
    } else if (detailedInsights.length > 0) {
        breakdown.insight_quality += 7;
    } else {
        issues.push("Shallow insights");
    }

    // Check for data-backed insights (has chart or metrics)
    const dataBackedCount = insights.filter(i =>
        i.chart_config || i.chartData || i.projectedImpact
    ).length;

    if (dataBackedCount >= insights.length * 0.6) {
        breakdown.insight_quality += 5;
        strengths.push("Data-backed insights");
    }

    // 4. COMPLETENESS (15 points)
    if (report.key_metrics) {
        const requiredMetrics = ['spend', 'conversions', 'cpa', 'roas'];
        const hasAllMetrics = requiredMetrics.every(m => report.key_metrics[m]);

        if (hasAllMetrics) {
            breakdown.completeness += 10;
        } else {
            breakdown.completeness += 5;
            issues.push("Missing metrics");
        }
    }

    if (report.trends && Array.isArray(report.trends) && report.trends.length > 0) {
        breakdown.completeness += 5;
    }

    score = breakdown.content_depth + breakdown.data_validity +
        breakdown.insight_quality + breakdown.completeness;

    return {
        score: Math.round(score),
        issues,
        strengths,
        breakdown,
        isValid: score >= 60
    };
}

// ============================================================================
// SEMANTIC INSIGHT CLUSTERING
// ============================================================================

/**
 * Advanced semantic similarity using TF-IDF-like weighting
 */
function calculateSemanticSimilarity(i1, i2) {
    // Combine all text fields with weights
    const getWeightedText = (insight) => {
        const title = (insight.title || "").toLowerCase();
        const obs = (insight.observation || "").toLowerCase();
        const conc = (insight.conclusion || "").toLowerCase();

        // Title words count 3x, conclusion 2x, observation 1x
        return title.repeat(3) + " " + conc.repeat(2) + " " + obs;
    };

    const text1 = getWeightedText(i1);
    const text2 = getWeightedText(i2);

    // Tokenize and filter stopwords
    const stopwords = new Set([
        'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
        'of', 'with', 'is', 'are', 'was', 'were', 'been', 'be', 'have', 'has',
        'this', 'that', 'these', 'those', 'your', 'our', 'their'
    ]);

    const tokenize = (text) => {
        return text.split(/\s+/)
            .filter(w => w.length > 3 && !stopwords.has(w))
            .map(w => w.replace(/[^a-z0-9]/g, ''));
    };

    const words1 = new Set(tokenize(text1));
    const words2 = new Set(tokenize(text2));

    // Jaccard similarity with size penalty for very different lengths
    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);

    const jaccard = union.size > 0 ? intersection.size / union.size : 0;

    // Add type bonus - same type insights are more likely related
    const typeBonus = i1.insightType === i2.insightType ? 0.15 : 0;

    // Add impact correlation bonus
    const impactMatch = i1.projectedImpact && i2.projectedImpact &&
        i1.projectedImpact === i2.projectedImpact ? 0.10 : 0;

    return Math.min(1.0, jaccard + typeBonus + impactMatch);
}

/**
 * Hierarchical clustering with strength tiers
 */
/**
 * Hierarchical clustering with strength tiers (Optimized O(N*W))
 */
function clusterInsights(reports) {
    const allInsights = [];
    const MAX_INSIGHTS_PER_REPORT = 15; // Limit to prevent explosion

    reports.forEach((report, reportIdx) => {
        const insights = (report.deepInsights || report.strategic_grid || [])
            .slice(0, MAX_INSIGHTS_PER_REPORT); // CAP IT

        insights.forEach(insight => {
            allInsights.push({
                ...insight,
                reportIdx,
                reportScore: report.integrated_score,
                fileName: report.file_name || `Report ${reportIdx + 1}`,
                _id: `${reportIdx}-${(insight.title || "").substring(0, 50)}` // Prevent huge IDs
            });
        });
    });

    // OPTIMIZATION: Early exit if too many insights
    if (allInsights.length > 200) {
        logger.warn("synthesis.clustering.capped", {
            total: allInsights.length,
            capped: 200
        });
        allInsights.length = 200; // Truncate to first 200
    }

    if (allInsights.length === 0) return [];

    // Build similarity matrix
    const clusters = [];
    const used = new Set();

    allInsights.forEach((insight, i) => {
        if (used.has(i)) return;

        const cluster = {
            mainInsight: insight,
            similar: [],
            frequency: 1,
            avgScore: insight.reportScore,
            sources: [insight.fileName],
            strength: 'weak', // weak, moderate, strong, critical
            avgSimilarity: 0
        };

        let totalSimilarity = 0;
        let similarCount = 0;

        // OPTIMIZATION: Only compare with next N insights (sliding window)
        const WINDOW_SIZE = Math.min(100, allInsights.length - i - 1);
        const compareWith = allInsights.slice(i + 1, i + 1 + WINDOW_SIZE);

        compareWith.forEach((other, j) => {
            const actualIdx = i + j + 1;
            if (used.has(actualIdx)) return;

            const similarity = calculateSemanticSimilarity(insight, other);

            // Dynamic threshold based on cluster size
            const threshold = cluster.frequency === 1 ? 0.5 :
                cluster.frequency === 2 ? 0.45 : 0.4;

            if (similarity > threshold) {
                cluster.similar.push({ ...other, similarity });
                cluster.frequency++;
                cluster.avgScore = (cluster.avgScore * (cluster.frequency - 1) + other.reportScore) / cluster.frequency;

                if (!cluster.sources.includes(other.fileName)) {
                    cluster.sources.push(other.fileName);
                }

                totalSimilarity += similarity;
                similarCount++;
                used.add(actualIdx);
            }
        });

        cluster.avgSimilarity = similarCount > 0 ? totalSimilarity / similarCount : 0;

        // Determine strength tier
        if (cluster.frequency >= 4) cluster.strength = 'critical';
        else if (cluster.frequency === 3) cluster.strength = 'strong';
        else if (cluster.frequency === 2) cluster.strength = 'moderate';

        used.add(i);
        clusters.push(cluster);
    });

    // Sort by importance: strength > frequency > avgScore > avgSimilarity
    const strengthScore = { critical: 4, strong: 3, moderate: 2, weak: 1 };

    return clusters.sort((a, b) => {
        const strengthDiff = strengthScore[b.strength] - strengthScore[a.strength];
        if (strengthDiff !== 0) return strengthDiff;

        const freqDiff = b.frequency - a.frequency;
        if (freqDiff !== 0) return freqDiff;

        const scoreDiff = b.avgScore - a.avgScore;
        if (scoreDiff !== 0) return scoreDiff;

        return b.avgSimilarity - a.avgSimilarity;
    });
}

// ============================================================================
// ADVANCED CONTRADICTION DETECTION
// ============================================================================

/**
 * Multi-faceted contradiction analysis
 */
function detectContradictions(reports) {
    const contradictions = [];

    reports.forEach((r1, i) => {
        reports.slice(i + 1).forEach((r2, j) => {
            const idx2 = i + j + 1;

            // TYPE 1: Score-Recommendation Mismatch
            const scoreDiff = Math.abs(r1.integrated_score - r2.integrated_score);
            if (scoreDiff > 30) {
                const r1Recs = extractKeyPhrases(r1);
                const r2Recs = extractKeyPhrases(r2);

                const commonPhrases = r1Recs.filter(p => r2Recs.includes(p));

                if (commonPhrases.length > 3) {
                    contradictions.push({
                        type: "score_recommendation_mismatch",
                        severity: "high",
                        reports: [i, idx2],
                        scoreDiff,
                        commonRecommendations: commonPhrases.slice(0, 3),
                        explanation: `Reports have ${scoreDiff}-point score difference but similar recommendations. Likely due to different data segments or time periods.`
                    });
                }
            }

            // TYPE 2: Inverse Insights (same topic, opposite conclusions)
            const r1Insights = r1.deepInsights || r1.strategic_grid || [];
            const r2Insights = r2.deepInsights || r2.strategic_grid || [];

            r1Insights.forEach(i1 => {
                r2Insights.forEach(i2 => {
                    const topicSim = calculateSemanticSimilarity(i1, i2);
                    const typeOpposite = (i1.insightType === 'DRIVER' && i2.insightType === 'RISK') ||
                        (i1.insightType === 'RISK' && i2.insightType === 'DRIVER');

                    if (topicSim > 0.6 && typeOpposite) {
                        contradictions.push({
                            type: "inverse_insight",
                            severity: "medium",
                            reports: [i, idx2],
                            insight1: { title: i1.title, type: i1.insightType },
                            insight2: { title: i2.title, type: i2.insightType },
                            explanation: `Same topic ("${i1.title}") classified differently. Could indicate temporal change or segment difference.`
                        });
                    }
                });
            });

            // TYPE 3: Metric Conflicts (same metric, very different values)
            if (r1.key_metrics && r2.key_metrics) {
                const m1 = r1.key_metrics;
                const m2 = r2.key_metrics;

                ['roas', 'cpa', 'ctr'].forEach(metric => {
                    const v1 = parseFloat(String(m1[metric] || "0").replace(/[^0-9.]/g, ""));
                    const v2 = parseFloat(String(m2[metric] || "0").replace(/[^0-9.]/g, ""));

                    if (v1 > 0 && v2 > 0) {
                        const ratio = Math.max(v1, v2) / Math.min(v1, v2);
                        if (ratio > 2.5) {
                            contradictions.push({
                                type: "metric_conflict",
                                severity: ratio > 5 ? "high" : "medium",
                                reports: [i, idx2],
                                metric,
                                values: [v1, v2],
                                ratio: ratio.toFixed(1),
                                explanation: `${metric.toUpperCase()} differs by ${ratio.toFixed(1)}x. Verify data sources or segment filters.`
                            });
                        }
                    }
                });
            }
        });
    });

    return contradictions;
}

/**
 * Extract key action phrases from report
 */
function extractKeyPhrases(report) {
    const text = [
        ...(report.strategic_grid || []).map(s => s.recommendation),
        ...(report.deepInsights || []).map(i => i.recommendation)
    ].filter(Boolean).join(" ").toLowerCase();

    // Extract action verbs + objects (simplified NLP)
    const actionPatterns = [
        /(?:increase|decrease|scale|pause|stop|optimize|test|improve|reduce)\s+\w+/g,
        /(?:focus on|invest in|shift to|allocate to)\s+\w+/g
    ];

    const phrases = new Set();
    actionPatterns.forEach(pattern => {
        const matches = text.match(pattern) || [];
        matches.forEach(m => phrases.add(m));
    });

    return Array.from(phrases);
}

// ============================================================================
// STATISTICAL CONFIDENCE SCORING
// ============================================================================

/**
 * Bayesian-inspired confidence calculation
 */
function calculateConfidenceScore(reports, clusters, contradictions, qualityAssessments) {
    // Start with base confidence
    let confidence = 100;
    const factors = [];

    // FACTOR 1: Sample Size (-20 if <3, -10 if <5)
    if (reports.length < 3) {
        confidence -= 20;
        factors.push({ factor: "small_sample", impact: -20, detail: `Only ${reports.length} reports` });
    } else if (reports.length < 5) {
        confidence -= 10;
        factors.push({ factor: "limited_sample", impact: -10 });
    } else if (reports.length >= 10) {
        confidence += 5; // Bonus for large sample
        factors.push({ factor: "large_sample", impact: +5 });
    }

    // FACTOR 2: Quality Distribution
    const avgQuality = qualityAssessments.reduce((s, a) => s + a.score, 0) / qualityAssessments.length;
    const qualityStdDev = calculateStdDev(qualityAssessments.map(a => a.score));

    const qualityPenalty = (100 - avgQuality) * 0.25;
    confidence -= qualityPenalty;
    factors.push({
        factor: "avg_quality",
        impact: -qualityPenalty,
        detail: `Avg quality: ${avgQuality.toFixed(1)}/100`
    });

    if (qualityStdDev > 20) {
        confidence -= 10;
        factors.push({ factor: "quality_variance", impact: -10, detail: "Inconsistent report quality" });
    }

    // FACTOR 3: Contradiction Severity
    const highSevContradictions = contradictions.filter(c => c.severity === 'high').length;
    const medSevContradictions = contradictions.filter(c => c.severity === 'medium').length;

    const contradictionPenalty = highSevContradictions * 8 + medSevContradictions * 4;
    confidence -= contradictionPenalty;

    if (contradictionPenalty > 0) {
        factors.push({
            factor: "contradictions",
            impact: -contradictionPenalty,
            detail: `${highSevContradictions} high, ${medSevContradictions} medium severity`
        });
    }

    // FACTOR 4: Pattern Strength (BONUS)
    const criticalPatterns = clusters.filter(c => c.strength === 'critical').length;
    const strongPatterns = clusters.filter(c => c.strength === 'strong').length;

    const patternBonus = criticalPatterns * 8 + strongPatterns * 4;
    confidence += patternBonus;

    if (patternBonus > 0) {
        factors.push({
            factor: "strong_patterns",
            impact: +patternBonus,
            detail: `${criticalPatterns} critical, ${strongPatterns} strong patterns`
        });
    }

    // FACTOR 5: Score Variance
    const scores = reports.map(r => r.integrated_score);
    const scoreStdDev = calculateStdDev(scores);

    if (scoreStdDev > 25) {
        confidence -= 15;
        factors.push({
            factor: "high_score_variance",
            impact: -15,
            detail: `StdDev: ${scoreStdDev.toFixed(1)}`
        });
    } else if (scoreStdDev < 10) {
        confidence += 5; // Very consistent = reliable
        factors.push({ factor: "consistent_scores", impact: +5 });
    }

    // FACTOR 6: Data Coverage
    const avgDataRows = reports.reduce((sum, r) => {
        const rows = r._meta?.rowsAnalyzed || r.csvMeta?.usedRows || 100;
        return sum + rows;
    }, 0) / reports.length;

    if (avgDataRows < 50) {
        confidence -= 15;
        factors.push({ factor: "thin_data", impact: -15, detail: `Avg ${Math.round(avgDataRows)} rows` });
    } else if (avgDataRows > 500) {
        confidence += 5;
        factors.push({ factor: "rich_data", impact: +5 });
    }

    return {
        score: Math.max(0, Math.min(100, Math.round(confidence))),
        factors,
        breakdown: {
            sampleSize: reports.length,
            avgQuality: Math.round(avgQuality),
            contradictions: contradictions.length,
            strongPatterns: criticalPatterns + strongPatterns,
            scoreVariance: Math.round(scoreStdDev)
        }
    };
}

// ============================================================================
// ADAPTIVE CONTEXT BUILDING
// ============================================================================

/**
 * Build synthesis context with adaptive detail level
 */
function buildEnhancedContext(reports, clusters, contradictions, qualityAssessments, confidenceResult) {
    const topClusters = clusters.slice(0, 15); // More clusters for better analysis

    let context = `# SYNTHESIS QUALITY ASSESSMENT

**Confidence Score: ${confidenceResult.score}/100**
${confidenceResult.factors.map(f => `  - ${f.factor}: ${f.impact > 0 ? '+' : ''}${f.impact} ${f.detail || ''}`).join('\n')}

**Quality Metrics:**
- Average Report Quality: ${(qualityAssessments.reduce((s, a) => s + a.score, 0) / qualityAssessments.length).toFixed(1)}/100
- Quality Range: ${Math.min(...qualityAssessments.map(a => a.score))}-${Math.max(...qualityAssessments.map(a => a.score))}
- Total Quality Issues: ${qualityAssessments.flatMap(a => a.issues).length}
- Total Strengths: ${qualityAssessments.flatMap(a => a.strengths).length}

**Pattern Analysis:**
- Total Clusters: ${clusters.length}
- Critical Patterns (4+ reports): ${clusters.filter(c => c.strength === 'critical').length}
- Strong Patterns (3 reports): ${clusters.filter(c => c.strength === 'strong').length}
- Moderate Patterns (2 reports): ${clusters.filter(c => c.strength === 'moderate').length}

**Contradiction Status:**
- Total Contradictions: ${contradictions.length}
- High Severity: ${contradictions.filter(c => c.severity === 'high').length}
- Medium Severity: ${contradictions.filter(c => c.severity === 'medium').length}

---

`;

    // CRITICAL & STRONG PATTERNS (Priority insights)
    const priorityPatterns = topClusters.filter(c => c.strength === 'critical' || c.strength === 'strong');
    if (priorityPatterns.length > 0) {
        context += `## PRIORITY CROSS-REPORT PATTERNS\n\n`;

        priorityPatterns.forEach((cluster, i) => {
            context += `### ${i + 1}. ${cluster.mainInsight.title} [${cluster.strength.toUpperCase()}]\n`;
            context += `**Frequency:** ${cluster.frequency} reports (avg similarity: ${(cluster.avgSimilarity * 100).toFixed(0)}%)\n`;
            context += `**Sources:** ${cluster.sources.join(", ")}\n`;
            context += `**Avg Score:** ${cluster.avgScore.toFixed(1)}/100\n`;
            context += `**Type:** ${cluster.mainInsight.insightType}\n`;
            context += `**Core Observation:** ${cluster.mainInsight.observation?.substring(0, 150)}...\n`;

            if (cluster.similar.length > 0) {
                context += `**Variations:**\n`;
                cluster.similar.slice(0, 2).forEach(s => {
                    context += `  - "${s.title}" (similarity: ${(s.similarity * 100).toFixed(0)}%)\n`;
                });
            }
            context += `\n`;
        });
    }

    // MODERATE PATTERNS (Secondary insights)
    const moderatePatterns = topClusters.filter(c => c.strength === 'moderate');
    if (moderatePatterns.length > 0) {
        context += `## SECONDARY PATTERNS\n\n`;
        moderatePatterns.slice(0, 5).forEach((cluster, i) => {
            context += `${i + 1}. "${cluster.mainInsight.title}" (2 reports: ${cluster.sources.join(", ")})\n`;
        });
        context += `\n`;
    }

    // CONTRADICTIONS (Must address)
    if (contradictions.length > 0) {
        context += `## CONTRADICTIONS TO RESOLVE\n\n`;
        contradictions.forEach((c, i) => {
            context += `### ${i + 1}. ${c.type.toUpperCase()} [${c.severity} severity]\n`;
            context += `**Reports:** ${c.reports.map(r => reports[r].file_name || `Report ${r + 1}`).join(" vs ")}\n`;
            context += `**Explanation:** ${c.explanation}\n`;

            if (c.type === 'score_recommendation_mismatch') {
                context += `**Score Difference:** ${c.scoreDiff} points\n`;
                context += `**Common Recommendations:** ${c.commonRecommendations.join(", ")}\n`;
            } else if (c.type === 'inverse_insight') {
                context += `**Insight 1:** ${c.insight1.title} (${c.insight1.type})\n`;
                context += `**Insight 2:** ${c.insight2.title} (${c.insight2.type})\n`;
            } else if (c.type === 'metric_conflict') {
                context += `**Metric:** ${c.metric.toUpperCase()}\n`;
                context += `**Values:** ${c.values[0].toFixed(2)} vs ${c.values[1].toFixed(2)} (${c.ratio}x difference)\n`;
            }
            context += `\n`;
        });
    }

    // INDIVIDUAL REPORTS (Condensed)
    context += `## INDIVIDUAL REPORT SUMMARIES\n\n`;
    reports.forEach((r, i) => {
        const quality = qualityAssessments[i];
        context += `### Report ${i + 1}: ${r.file_name || 'Unnamed'}\n`;
        context += `**Quality:** ${quality.score}/100 ${quality.strengths.length > 0 ? `✓ ${quality.strengths.join(", ")}` : ''} ${quality.issues.length > 0 ? `⚠ ${quality.issues.join(", ")}` : ''}\n`;
        context += `**Score:** ${r.integrated_score}/100\n`;
        context += `**Headline:** ${r.executive_verdict?.headline || "N/A"}\n`;
        context += `**Summary:** ${r.executive_verdict?.summary?.substring(0, 200)}...\n`;

        // Top insights dari report
        const insights = (r.deepInsights || r.strategic_grid || []).slice(0, 3);
        if (insights.length > 0) {
            context += `**Top Insights:**\n`;
            insights.forEach(ins => {
                context += `  - [${ins.insightType || ins.category}] ${ins.title}\n`;
            });
        }
        context += `\n`;
    });

    return context;
}

// ============================================================================
// DIMENSIONAL BREAKDOWN DETECTION (Same-Campaign Multi-View)
// ============================================================================

/**
 * Detect if multiple reports are dimensional views of the SAME campaign
 * (e.g., Age breakdown, Device breakdown, Gender breakdown - all same spend)
 */
function detectDimensionalBreakdowns(reports) {
    const spends = reports.map(r => {
        const spend = r.key_metrics?.spend || r.truthMetrics?.spend || 0;
        return Math.round(parseFloat(String(spend).replace(/[^0-9.]/g, '')) * 100) / 100;
    });

    const uniqueSpends = [...new Set(spends)];
    const isSameCampaign = uniqueSpends.length === 1 && uniqueSpends[0] > 0;

    const dimensions = reports.map(r => {
        const fileName = r.file_name || r._meta?.fileName || '';
        const match = fileName.match(/(Age|Device|Gender|Platform|Placement|Day|Week|Month|Time)/i);
        return match ? match[1] : 'Unknown';
    });

    return {
        isSameCampaign,
        sharedSpend: uniqueSpends[0] || 0,
        totalFiles: reports.length,
        dimensions,
        confidence: isSameCampaign ? 'High' : 'Low'
    };
}

// ============================================================================
// SAME-CAMPAIGN DIMENSIONAL SYNTHESIS HANDLER
// ============================================================================

/**
 * Handle synthesis for multiple dimensional views of the SAME campaign
 * (e.g., Age breakdown, Device breakdown - all with identical spend)
 * 
 * ✅ FIX: Now handles partial/failed reports gracefully using truthMetrics fallback
 */
async function handleSameCampaignSynthesis(reports, dimensions, requestId, res) {
    try {
        logger.info("synthesis.same_campaign.start", {
            requestId,
            reportCount: reports.length,
            dimensions
        });

        // ✅ FIX: Check for partial/failed reports upfront
        const partialReports = reports.filter(r => r.partial === true || r.error_type);
        const successfulReports = reports.filter(r => !r.partial && !r.error_type);
        const allPartial = partialReports.length === reports.length;

        logger.info("synthesis.same_campaign.report_status", {
            requestId,
            total: reports.length,
            partial: partialReports.length,
            successful: successfulReports.length,
            allPartial
        });

        // Use first report's metrics (all are identical for same campaign)
        const baseReport = reports[0];
        const baseMetrics = baseReport.truthMetrics || baseReport.key_metrics || {};

        // ✅ FIX: Handle case where all reports are partial (AI analysis failed)
        if (allPartial) {
            logger.warn("synthesis.same_campaign.all_partial_fallback", {
                requestId,
                reason: "All reports are partial, using truthMetrics fallback"
            });

            return createTruthMetricsFallbackSynthesis(reports, dimensions, baseMetrics, requestId, res);
        }

        // Use successful reports for insights, but keep baseMetrics from any report
        const reportsForInsights = successfulReports.length > 0 ? successfulReports : reports;

        // Merge insights with dimension prefixes (null-safe)
        const allInsights = reportsForInsights.flatMap((report, idx) => {
            const dimension = dimensions[idx] || 'Unknown';
            const insights = report.deepInsights || report.strategic_grid || [];
            if (!Array.isArray(insights)) return [];

            return insights.map(insight => {
                if (!insight) return null;
                return {
                    ...insight,
                    dimension,
                    title: `[${dimension}] ${insight.title || 'Insight'}`,
                    observation: insight.observation || '',
                    conclusion: insight.conclusion || '',
                    recommendation: insight.recommendation || ''
                };
            }).filter(Boolean);
        });

        // Rank by impact and take top 12
        const impactOrder = { High: 3, Medium: 2, Low: 1 };
        const topInsights = allInsights
            .sort((a, b) => (impactOrder[b.impact] || 0) - (impactOrder[a.impact] || 0))
            .slice(0, 12);

        // Merge strategic grid (deduplicated) - null-safe
        const strategicGrid = mergeStrategicGridDimensional(reportsForInsights);

        // Create unified verdict
        const uniqueDimensions = [...new Set(dimensions.filter(d => d && d !== 'Unknown'))];
        const dimensionList = uniqueDimensions.join(', ') || 'multiple views';

        // ✅ FIX: Adjust verdict if some reports were partial
        let verdictNote = '';
        if (partialReports.length > 0 && successfulReports.length > 0) {
            verdictNote = ` Note: ${partialReports.length} of ${reports.length} analyses had partial data.`;
        }

        const executiveVerdict = {
            headline: `Multi-Dimensional Campaign Analysis Complete`,
            summary: `Analyzed ${reports.length} dimensional breakdowns (${dimensionList}) of the same campaign. Key findings have been consolidated, showing consistent metrics across all views with dimension-specific insights identified.${verdictNote}`
        };

        // Format metrics consistently (null-safe)
        const formattedMetrics = {
            spend: formatMetricValue(baseMetrics.spend, 'currency'),
            revenue: formatMetricValue(baseMetrics.revenue, 'currency'),
            roas: formatMetricValue(baseMetrics.roas, 'number') + 'x',
            conversions: formatMetricValue(baseMetrics.conversions, 'number'),
            cpa: formatMetricValue(baseMetrics.cpa, 'currency'),
            ctr: formatMetricValue(baseMetrics.ctr, 'percent'),
            impressions: formatMetricValue(baseMetrics.impressions, 'number'),
            clicks: formatMetricValue(baseMetrics.clicks, 'number')
        };

        const synthesized = {
            integrated_score: baseReport.integrated_score || baseReport.overallScore || 65,
            executive_verdict: executiveVerdict,
            key_metrics: formattedMetrics,
            deepInsights: topInsights.length > 0 ? topInsights : createFallbackInsights(baseMetrics),
            strategic_grid: strategicGrid.length > 0 ? strategicGrid : createFallbackActions(baseMetrics),
            trends: baseReport.trends || [],
            action_center: (strategicGrid.length > 0 ? strategicGrid : createFallbackActions(baseMetrics)).slice(0, 3),
            _meta: {
                requestId,
                synthesisType: 'same-campaign-multi-dimensional',
                dimensions: uniqueDimensions,
                filesProcessed: reports.length,
                partialReports: partialReports.length,
                timestamp: new Date().toISOString()
            }
        };

        logger.info("synthesis.same_campaign.complete", {
            requestId,
            dimensions: uniqueDimensions,
            insightsGenerated: topInsights.length,
            strategicActionsGenerated: strategicGrid.length
        });

        // ✅ LEARN FROM SAME-CAMPAIGN SYNTHESIS
        try {
            // Note: We need to get user info from the request context
            // This requires passing user to this function or using a different approach
            const synthesisScore = synthesized.integrated_score || 65;

            logger.info("synthesis.same_campaign.learning.attempt", {
                requestId,
                score: synthesisScore,
                dimensions: uniqueDimensions.length
            });

            // Learning will be handled by the caller if user context is available
        } catch (learnErr) {
            logger.warn("synthesis.same_campaign.learning.skipped", {
                requestId,
                reason: "No user context in this function"
            });
        }

        return res.status(200).json(synthesized);

    } catch (error) {
        logger.error("synthesis.same_campaign.error", {
            requestId,
            error: error.message,
            stack: error.stack
        });
        return res.status(500).json({
            error: error.message,
            code: "SAME_CAMPAIGN_SYNTHESIS_ERROR"
        });
    }
}

/**
 * Merge strategic grids from dimensional reports, deduplicating by title
 */
function mergeStrategicGridDimensional(reports) {
    const allActions = reports.flatMap(r => r.strategic_grid || []);
    const seen = new Set();

    return allActions
        .filter(action => {
            if (!action || !action.title) return false;
            const key = action.title.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        })
        .sort((a, b) => {
            const order = { High: 3, Medium: 2, Low: 1 };
            return (order[b.impact] || 0) - (order[a.impact] || 0);
        })
        .slice(0, 5);
}

/**
 * Format metric value for display
 */
function formatMetricValue(value, type) {
    if (value === null || value === undefined) return 'N/A';
    const num = parseFloat(String(value).replace(/[^0-9.-]/g, ''));
    if (isNaN(num)) return String(value);

    switch (type) {
        case 'currency':
            return '€' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        case 'percent':
            return num.toFixed(2) + '%';
        case 'number':
        default:
            return num.toLocaleString('en-US');
    }
}

// ============================================================================
// FALLBACK SYNTHESIS HELPERS (for partial/failed reports)
// ============================================================================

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
            impact: roas >= 2 ? 'High' : 'Medium',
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
            impact: 'Medium',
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
            impact: ctr >= 2 ? 'High' : 'Medium',
            category: 'ENGAGEMENT',
            insightType: ctr >= 1.5 ? 'DRIVER' : ctr < 0.5 ? 'RISK' : 'OPPORTUNITY'
        });
    }

    // Ensure at least 3 insights
    while (insights.length < 3) {
        insights.push({
            title: 'Data Analysis Required',
            observation: 'Additional campaign data needed for deeper analysis.',
            conclusion: 'Current data provides limited visibility.',
            recommendation: 'Upload more campaign data for comprehensive insights.',
            confidence: 'Low',
            impact: 'Low',
            category: 'DATA_QUALITY',
            insightType: 'OPPORTUNITY'
        });
    }

    return insights;
}

/**
 * Create fallback strategic actions from truthMetrics
 */
function createFallbackActions(metrics) {
    const actions = [];

    const roas = parseFloat(metrics.roas) || 0;
    const cpa = parseFloat(metrics.cpa) || 0;
    const ctr = parseFloat(metrics.ctr) || 0;

    // Add contextual actions based on metrics
    if (roas < 1.5) {
        actions.push({
            title: 'Improve ROAS',
            description: 'Current ROAS suggests optimization opportunities in targeting or creative.',
            impact: 'High',
            effort: 'Medium',
            category: 'EFFICIENCY'
        });
    }

    if (ctr < 1) {
        actions.push({
            title: 'Boost Ad Engagement',
            description: 'Low CTR indicates creative or targeting could be improved.',
            impact: 'Medium',
            effort: 'Medium',
            category: 'CREATIVE'
        });
    }

    // Always include these generic but useful actions
    actions.push({
        title: 'Analyze Audience Segments',
        description: 'Review dimensional data to identify top-performing segments.',
        impact: 'Medium',
        effort: 'Low',
        category: 'TARGETING'
    });

    actions.push({
        title: 'A/B Test Creative Variations',
        description: 'Test different ad formats and messaging to optimize performance.',
        impact: 'Medium',
        effort: 'Medium',
        category: 'CREATIVE'
    });

    actions.push({
        title: 'Monitor Conversion Funnel',
        description: 'Ensure landing page and checkout are optimized for conversions.',
        impact: 'High',
        effort: 'Low',
        category: 'CONVERSION'
    });

    return actions.slice(0, 5);
}

/**
 * Create complete fallback synthesis when ALL reports are partial
 * Uses truthMetrics to generate a basic but useful report
 */
function createTruthMetricsFallbackSynthesis(reports, dimensions, baseMetrics, requestId, res) {
    const uniqueDimensions = [...new Set(dimensions.filter(d => d && d !== 'Unknown'))];
    const dimensionList = uniqueDimensions.join(', ') || 'multiple views';

    // Generate insights from truthMetrics
    const fallbackInsights = createFallbackInsights(baseMetrics);
    const fallbackActions = createFallbackActions(baseMetrics);

    // Calculate an estimated score based on metrics
    const roas = parseFloat(baseMetrics.roas) || 0;
    const ctr = parseFloat(baseMetrics.ctr) || 0;
    const estimatedScore = Math.min(100, Math.max(30,
        40 + (roas * 10) + (ctr * 5)
    ));

    const formattedMetrics = {
        spend: formatMetricValue(baseMetrics.spend, 'currency'),
        revenue: formatMetricValue(baseMetrics.revenue, 'currency'),
        roas: formatMetricValue(baseMetrics.roas, 'number') + 'x',
        conversions: formatMetricValue(baseMetrics.conversions, 'number'),
        cpa: formatMetricValue(baseMetrics.cpa, 'currency'),
        ctr: formatMetricValue(baseMetrics.ctr, 'percent'),
        impressions: formatMetricValue(baseMetrics.impressions, 'number'),
        clicks: formatMetricValue(baseMetrics.clicks, 'number')
    };

    const synthesized = {
        integrated_score: Math.round(estimatedScore),
        executive_verdict: {
            headline: `Campaign Analysis: ${formattedMetrics.spend} Spend, ${formattedMetrics.roas} ROAS`,
            summary: `Analyzed ${reports.length} dimensional breakdowns (${dimensionList}). AI deep analysis was limited; insights are generated from core metrics. Campaign spent ${formattedMetrics.spend} with ${formattedMetrics.conversions} conversions at ${formattedMetrics.cpa} CPA.`
        },
        key_metrics: formattedMetrics,
        deepInsights: fallbackInsights,
        strategic_grid: fallbackActions,
        action_center: fallbackActions.slice(0, 3),
        trends: [],
        _meta: {
            requestId,
            synthesisType: 'same-campaign-truthmetrics-fallback',
            dimensions: uniqueDimensions,
            filesProcessed: reports.length,
            fallbackReason: 'all_reports_partial',
            timestamp: new Date().toISOString()
        }
    };

    logger.info("synthesis.same_campaign.fallback_complete", {
        requestId,
        score: estimatedScore,
        insightCount: fallbackInsights.length,
        actionCount: fallbackActions.length
    });

    return res.status(200).json(synthesized);
}

// ============================================================================
// MAIN SYNTHESIS ENDPOINT
// ============================================================================

const geminiSynthesizeReport = onRequest({
    timeoutSeconds: 300,
    memory: "1GiB",
    secrets: [geminiApiKey],
    cors: true
}, async (req, res) => {
    if (setCors(req, res)) return;

    const requestId = "syn_" + Date.now();
    const startTime = Date.now();

    try {
        const inputData = readInput(req);

        // 2. Verify Firebase authentication token
        let user;
        try {
            user = await verifyAuth(req);
        } catch (authErr) {
            logger.warn("synthesis.auth_failed", {
                requestId,
                error: authErr.message
            });
            return handleAuthError(authErr, res);
        }

        const { reports, context, options = {} } = inputData || {};

        // Validation
        if (!reports || !Array.isArray(reports)) {
            return createErrorResponse(res, 400, "INVALID_INPUT", "Reports must be an array.");
        }

        // CACHING: Check if we have this synthesis already
        // Ignore cache if creative mode is on (randomness desired) or if forced refresh
        if (!options.creative && !options.refresh) {
            try {
                const reportHash = crypto
                    .createHash('md5')
                    .update(JSON.stringify(reports.map(r => (r.file_name || "") + (r.integrated_score || 0))))
                    .digest('hex');

                const cacheKey = `syn_${user.uid}_${reportHash}_${context ? 'ctx' : 'noctx'}`;
                const cached = synthesisCache.get(cacheKey);

                if (cached) {
                    logger.info("synthesis.cache.hit", { requestId, cacheKey });
                    return res.status(200).json({
                        ...cached,
                        _meta: {
                            ...cached._meta,
                            requestId, // Update requestId for tracking
                            fromCache: true,
                            cacheAgeMs: Date.now() - (cached._meta.timestamp || Date.now())
                        }
                    });
                }

                // Attach key to req to use later
                req.synthesisCacheKey = cacheKey;
            } catch (err) {
                logger.warn("synthesis.cache.check_failed", { error: err.message });
            }
        }

        if (reports.length < 2) {
            return createErrorResponse(res, 400, "INSUFFICIENT_DATA", "Must provide at least 2 reports to synthesize.");
        }

        if (reports.length > 20) {
            return createErrorResponse(res, 400, "TOO_MANY_REPORTS", "Maximum 20 reports allowed for synthesis.");
        }

        logger.info("synthesis.start", {
            requestId,
            reportCount: reports.length,
            userId: user.uid
        });

        // Extract options
        const { isSameCampaign = false, dimensions = [], creative = true } = options;

        // ✅ FIX: ALWAYS trust frontend flag (no fallback to auto-detection)
        if (isSameCampaign && dimensions && dimensions.length > 0) {
            logger.info("synthesis.routing.same_campaign", {
                requestId,
                filesAnalyzed: reports.length,
                dimensions,
                source: 'frontend_explicit'
            });

            return handleSameCampaignSynthesis(
                reports,
                dimensions,
                requestId,
                res
            );
        }

        // If frontend says NOT same-campaign, proceed to multi-campaign synthesis
        logger.info("synthesis.routing.multi_campaign", {
            requestId,
            reason: isSameCampaign ? 'dimensions_missing' : 'different_campaigns'
        });


        // QUALITY ASSESSMENT
        const qualityAssessments = reports.map(assessReportQuality);
        const validReports = reports.filter((_, i) => qualityAssessments[i].isValid);

        if (validReports.length < 2) {
            logger.error("synthesis.quality_check_failed", {
                requestId,
                total: reports.length,
                valid: validReports.length,
                breakdowns: qualityAssessments.map(a => a.breakdown)
            });
            return createErrorResponse(res, 400, "LOW_QUALITY_REPORTS",
                `Only ${validReports.length} reports passed quality check. Need at least 2.`);
        }

        const lowQualityCount = qualityAssessments.filter(a => a.score < 70).length;
        if (lowQualityCount > 0) {
            logger.warn("synthesis.quality_warning", {
                requestId,
                lowQualityCount,
                avgQuality: qualityAssessments.reduce((s, a) => s + a.score, 0) / reports.length,
                issues: qualityAssessments.flatMap(a => a.issues).slice(0, 10)
            });
        }

        // INSIGHT CLUSTERING
        const clusters = clusterInsights(validReports);
        logger.info("synthesis.clustering_complete", {
            requestId,
            totalClusters: clusters.length,
            critical: clusters.filter(c => c.strength === 'critical').length,
            strong: clusters.filter(c => c.strength === 'strong').length,
            moderate: clusters.filter(c => c.strength === 'moderate').length
        });

        // CONTRADICTION DETECTION
        const contradictions = detectContradictions(validReports);
        if (contradictions.length > 0) {
            logger.warn("synthesis.contradictions_found", {
                requestId,
                count: contradictions.length,
                highSeverity: contradictions.filter(c => c.severity === 'high').length,
                types: contradictions.map(c => c.type)
            });
        }

        // STATISTICS
        const scores = validReports.map(r => r.integrated_score);
        const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
        const minScore = Math.min(...scores);
        const maxScore = Math.max(...scores);
        const stdDev = calculateStdDev(scores);

        // CONFIDENCE CALCULATION
        const confidenceResult = calculateConfidenceScore(
            validReports,
            clusters,
            contradictions,
            qualityAssessments.filter((_, i) => validReports.includes(reports[i]))
        );

        // BUILD ENHANCED CONTEXT
        const enhancedContext = buildEnhancedContext(
            validReports,
            clusters,
            contradictions,
            qualityAssessments.filter((_, i) => validReports.includes(reports[i])),
            confidenceResult
        );

        // ADAPTIVE PROMPT STRATEGY
        const promptStrategy = confidenceResult.score >= 80 ? 'assertive' :
            confidenceResult.score >= 60 ? 'balanced' : 'conservative';

        // ═══════════════════════════════════════════════════════════════
        // LEARNING CONTEXT INJECTION
        // ═══════════════════════════════════════════════════════════════
        let userLearningContext = "";
        try {
            const learningResult = await buildLearningContext({
                apiKey: geminiApiKey.value(),
                userId: user.uid,
                workspaceId: user.workspaceId || null,
                query: `synthesis ${reports.map(r => r.file_name || '').join(' ')}`,
                actionType: 'csv_synthesis',
                language: 'en'
            });

            userLearningContext = learningResult.contextString || "";

            logger.info("synthesis.learning_context.loaded", {
                requestId,
                memoryCount: learningResult.memoryCount || 0,
                contextLength: userLearningContext.length
            });
        } catch (err) {
            logger.warn("synthesis.learning_context.failed", {
                requestId,
                error: err.message
            });
        }

        const strategicGuidance = {
            assertive: "You have high-quality data with strong patterns. Be confident in your recommendations and prioritize action over hedging.",
            balanced: "Data quality is adequate with some patterns. Balance confidence with appropriate caveats. Highlight both strengths and limitations.",
            conservative: "Data has quality issues or contradictions. Be explicit about uncertainties. Focus on what IS clear rather than speculation."
        };

        // ============================================================================
        // DYNAMIC BENCHMARKING (Search + Cache + Fallback)
        // ============================================================================

        // 1. Detect Industry
        // 1. Detect Industry
        const industrySignal = detectIndustryFromReports(validReports);

        logger.info("synthesis.industry_detection", {
            detected: industrySignal.industry,
            confidence: industrySignal.confidence,
            signals: industrySignal.signals
        });

        // 2. Fetch Benchmarks
        const { getCachedBenchmarks, cacheBenchmarks, getFallbackBenchmarks, conductMarketResearch } = require('./benchmarks');
        const { callGeminiWithSearch } = require('./gemini');

        let benchmarkData = null;
        let benchmarkSourceType = 'none';

        try {
            // Check Cache
            const region = options.region || industrySignal.signals.region || 'Global';
            benchmarkData = getCachedBenchmarks(industrySignal.industry, region);

            if (benchmarkData) {
                benchmarkSourceType = 'cache';
            } else {
                // Search
                if (options.enableSearch !== false) { // Default true
                    try {
                        benchmarkData = await conductMarketResearch({
                            apiKey: geminiApiKey.value(),
                            industry: industrySignal.industry,
                            region: region
                        });

                        if (benchmarkData && benchmarkData.cpa > 0) {
                            benchmarkSourceType = 'search';
                            cacheBenchmarks(industrySignal.industry, region, benchmarkData);
                        }
                    } catch (err) {
                        logger.warn("synthesis.search_failed", { error: err.message });
                    }
                }
            }

            // Fallback
            if (!benchmarkData) {
                benchmarkData = getFallbackBenchmarks(industrySignal.industry, region);
                benchmarkSourceType = 'fallback';
            }

        } catch (e) {
            logger.error("synthesis.benchmarking_error", { error: e.message });
            benchmarkData = getFallbackBenchmarks('generic', 'Global');
            benchmarkSourceType = 'emergency_fallback';
        }

        logger.info("synthesis.benchmarks_ready", {
            type: benchmarkSourceType,
            data: benchmarkData
        });

        // ENHANCED PROMPT WITH BENCHMARKS
        const prompt = `
You are a Chief Marketing Strategist performing HIGH-QUALITY synthesis of ${validReports.length} analysis reports.

# INDUSTRY CONTEXT
- Detected Industry: ${industrySignal.industry}
- Region: ${industrySignal.signals.region || 'Global'}
- Benchmark Source: ${benchmarkSourceType.toUpperCase()} (${benchmarkData.source || 'Internal Data'})

## LIVE PERFORMANCE BENCHMARKS (2024/2025)
Use these SPECIFIC numbers to score the user's performance. Do NOT use generic standards.
- Average CPA: ${formatMetricValue(benchmarkData.cpa, 'currency')}
- Average CTR: ${formatMetricValue(benchmarkData.ctr, 'percent')}
- Average ROAS: ${formatMetricValue(benchmarkData.roas, 'number')}x
- Average CPM: ${formatMetricValue(benchmarkData.cpm, 'currency')}

**SCORING RULES:**
- If User CPA < Benchmark CPA = EXCELLENT (+Score)
- If User CPA > Benchmark CPA by 2x = CRITICAL (-Score)
- Adjust integrated_score based on this comparison.

# SYNTHESIS CONFIDENCE: ${confidenceResult.score}/100 [${promptStrategy.toUpperCase()} STRATEGY]

${strategicGuidance[promptStrategy]}

# STATISTICAL OVERVIEW
- Average Score: ${avgScore.toFixed(1)}/100
- Score Range: ${minScore}-${maxScore}
- Standard Deviation: ${stdDev.toFixed(1)}
${context ? `- User Context: ${context}` : ''}
${userLearningContext ? `\n# USER PREFERENCES & LEARNED PATTERNS:\n${userLearningContext}` : ''}

${enhancedContext}

---

# SYNTHESIS REQUIREMENTS

## 1. Pattern Recognition & Weighting
- **CRITICAL patterns** (4+ reports): These are your PRIMARY insights. Weight heavily.
- **STRONG patterns** (3 reports): Secondary but reliable insights.
- **MODERATE patterns** (2 reports): Use if strong data backing exists.
- **Weak patterns** (1 report): Only include if exceptional quality/impact.

Weight formula: \`insight_priority = (frequency * avg_similarity * avg_score * impact_multiplier)\`

## 2. Contradiction Handling
${contradictions.length > 0 ?
                `**CRITICAL:** You MUST address these ${contradictions.length} contradictions in your analysis.
For each contradiction:
- Explain WHY it exists (segment difference? temporal? data quality?)
- Which interpretation is more reliable?
- Should we hedge or pick one side?

Types detected: ${[...new Set(contradictions.map(c => c.type))].join(", ")}` :
                '**POSITIVE SIGNAL:** No contradictions detected. Reports show good alignment.'}

## 3. Quality Filtering
- Minimum confidence: ${confidenceResult.score >= 70 ? 'MEDIUM' : 'HIGH'}
- Ignore vague claims without data backing
- Flag speculative recommendations clearly
- Cross-reference insights with actual metrics

## 4. Strategic Grid (Exactly 9 insights: 3 per category)

### Category Distribution:
- **Performance Drivers:** 3 insights (prioritize CRITICAL/STRONG patterns)
- **Watch-outs:** 3 insights (prioritize contradictions & risks)
- **Opportunities:** 3 insights (prioritize high-impact actionable items)

### Selection Criteria:
Each insight must score >70 on: \`(pattern_strength * data_quality * actionability * impact)\`

### Required Fields Per Insight:
- category: One of the 3 above
- title: Specific, data-backed (not generic)
- impact: "High" | "Medium" | "Low" based on projected metric change
- confidence: "High" | "Medium" | "Low" based on pattern strength
- observation: What the data shows (2-3 sentences, specific numbers)
- tag: Use appropriate tag from schema
- conclusion: What this means for performance (2-3 sentences)
- recommendation: Concrete action (2-3 sentences, specific)
- chart_config: Required - use most relevant chart type with actual data

## 5. Executive Verdict
- **HEADLINE MUST USE DYNAMIC BENCHMARK CONTEXT** (e.g. "CPA is 40% below Industry Average")
${confidenceResult.score >= 80 ?
                '- Headline: Strong, specific finding (the ONE thing that matters most)' :
                confidenceResult.score >= 60 ?
                    '- Headline: Balanced headline acknowledging both strengths and gaps' :
                    '- Headline: Conservative headline that acknowledges data limitations'}
- Summary: 3-4 sentences maximum. Lead with most important finding. Compare user metrics to the Industry Benchmarks provided above.
${confidenceResult.score < 70 ? '- Acknowledge confidence level and limitations explicitly.' : ''}

## 6. Score Calculation
- Base: ${avgScore.toFixed(1)} (weighted average)
- Adjustments allowed: ±5 points for pattern strength
- Adjustments allowed: ±5 points for contradiction resolution
- Adjustments allowed: ±5 points for data quality
- Maximum total adjustment: ±10 points from base
- **BENCHMARK ADJUSTMENT**: ±10 points based on industry comparison (Bonus for beating benchmarks)

## 7. Key Metrics (REQUIRED STRUCTURE)
You MUST return this exact JSON structure for key_metrics:
{
  "spend": "${avgScore > 70 ? 'Use synthesis average' : 'Use N/A if uncertain'}",
  "revenue": "...",
  "roas": "...",
  "conversions": "...",
  "cpa": "..."
}

${confidenceResult.score < 60 ?
                '⚠️ Due to low confidence, you MAY use "N/A" for metrics if synthesis is unreliable. Explain in summary.' :
                'Use synthesized averages. All metrics should be present.'}

---

# OUTPUT FORMAT

Return valid JSON matching the analysis schema.

**Quality Checklist:**
- [ ] Strategic grid has exactly 9 insights (3 per category)
- [ ] Each insight references specific data/patterns
- [ ] Contradictions are addressed (if any)
- [ ] Confidence level is appropriate to data quality
- [ ] Score is within ±10 points of base (${avgScore.toFixed(1)})
- [ ] Recommendations are actionable, not generic
- [ ] All required fields are present

**CRITICAL:** Prioritize accuracy and clarity over completeness. 
If data doesn't support a claim, DON'T make it.
        `.trim();

        // Add meta updates
        const metaExtras = {
            benchmarks_used: {
                industry: industrySignal.industry,
                region: industrySignal.signals.region,
                source_type: benchmarkSourceType,
                data: benchmarkData,
                // Pass Search Metadata
                search_model: benchmarkData?._meta?.search_model,
                search_tier: benchmarkData?._meta?.search_tier
            },
            industry_detection: industrySignal
        };

        logger.info("synthesis.calling_gemini", {
            requestId,
            promptLength: prompt.length,
            promptStrategy,
            confidenceScore: confidenceResult.score
        });

        // CALL GEMINI WITH NEW SEARCH-ENABLED (BUT HERE SEARCH DISABLED) FUNCTION FOR STRICT JSON
        const synthesisResult = await callGeminiWithSearch(prompt, {
            apiKey: geminiApiKey.value(),
            enableSearch: false, // We already fetched benchmarks above
            temperature: options.creative ? 0.6 : 0.3,
            maxOutputTokens: 8192,
            responseSchema: ANALYSIS_SCHEMA,
            systemInstruction: `You are an expert marketing analyst performing report synthesis. 
Your responses must be:
1. Data-driven (cite specific patterns and metrics)
2. Honest about confidence levels and limitations
3. Actionable (concrete recommendations, not theory)
4. Structured (follow the schema exactly)
5. STRICT JSON ONLY. No markdown. No code blocks. No explanations.

Quality threshold is ${confidenceResult.score >= 70 ? 'MEDIUM' : 'HIGH'}. Filter aggressively.`
        });

        const resultText = synthesisResult.text;

        // Add model metadata
        metaExtras.model_used = synthesisResult.model;
        metaExtras.model_tier = synthesisResult.tier;

        // PARSE & VALIDATE
        let parsed = safeParseJson(resultText);
        if (!parsed.ok) {
            logger.warn("synthesis.json_repair_attempt", {
                requestId,
                reason: "Initial JSON parse failed",
                error: parsed.error
            });

            // Attempt Repair
            const repairedText = await repairJsonWithGemini({
                apiKey: geminiApiKey.value(),
                brokenText: resultText
            });

            parsed = safeParseJson(repairedText);

            if (!parsed.ok) {
                logger.error("synthesis.parse_error_fatal", {
                    requestId,
                    error: parsed.error,
                    rawResponse: resultText.substring(0, 500)
                });
                throw new Error("Synthesis JSON Parse Failed (after repair): " + parsed.error);
            }

            logger.info("synthesis.json_repair_success", { requestId });
        }

        const processingTime = Date.now() - startTime;

        // OUTPUT QUALITY CHECK
        const outputQuality = assessReportQuality(parsed.data);
        if (outputQuality.score < 60) {
            logger.warn("synthesis.low_quality_output", {
                requestId,
                qualityScore: outputQuality.score,
                issues: outputQuality.issues
            });
        }

        logger.info("synthesis.complete", {
            requestId,
            processingTimeMs: processingTime,
            reportsProcessed: validReports.length,
            outputQuality: outputQuality.score,
            confidenceScore: confidenceResult.score
        });

        const responseMeta = {
            requestId,
            type: "synthesis",
            reportsCombined: validReports.length,
            reportsSkipped: reports.length - validReports.length,
            processingTimeMs: processingTime,
            quality: {
                outputScore: outputQuality.score,
                outputBreakdown: outputQuality.breakdown,
                confidenceScore: confidenceResult.score,
                confidenceFactors: confidenceResult.factors,
                avgInputQuality: qualityAssessments.reduce((s, a) => s + a.score, 0) / reports.length,
                issues: outputQuality.issues,
                strengths: outputQuality.strengths
            },
            statistics: {
                avgScore: parseFloat(avgScore.toFixed(1)),
                minScore,
                maxScore,
                scoreStdDev: stdDev
            },
            insights: {
                totalClusters: clusters.length,
                criticalPatterns: clusters.filter(c => c.strength === 'critical').length,
                strongPatterns: clusters.filter(c => c.strength === 'strong').length,
                contradictionsFound: contradictions.length,
                contradictionSeverity: {
                    high: contradictions.filter(c => c.severity === 'high').length,
                    medium: contradictions.filter(c => c.severity === 'medium').length
                },
                topPatterns: clusters.slice(0, 5).map(c => ({
                    title: c.mainInsight.title,
                    frequency: c.frequency,
                    strength: c.strength,
                    avgScore: parseFloat(c.avgScore.toFixed(1)),
                    avgSimilarity: parseFloat((c.avgSimilarity * 100).toFixed(0))
                }))
            },
            ...metaExtras, // Spread benchmark metadata here
            warnings: [
                ...(confidenceResult.score < 70 ? ['Medium-low confidence synthesis - review limitations'] : []),
                ...(confidenceResult.score < 50 ? ['Low confidence synthesis - use with caution'] : []),
                ...(contradictions.filter(c => c.severity === 'high').length > 0 ? ['High-severity contradictions present'] : []),
                ...(lowQualityCount > reports.length / 2 ? ['Many low-quality input reports'] : [])
            ]
        };

        // CACHING: Store result
        if (req.synthesisCacheKey) {
            synthesisCache.set(req.synthesisCacheKey, {
                ...parsed.data,
                _meta: {
                    ...responseMeta,
                    timestamp: Date.now() // For age calculation
                }
            });
        }

        // ═══════════════════════════════════════════════════════════════
        // LEARNING FROM SUCCESSFUL SYNTHESIS
        // ═══════════════════════════════════════════════════════════════
        const synthesisScore = typeof parsed.data.integrated_score === 'object'
            ? parsed.data.integrated_score.displayScore || parsed.data.integrated_score.aisScore
            : parsed.data.integrated_score;

        logger.info("synthesis.learning.attempt", {
            requestId,
            userId: user.uid,
            score: synthesisScore,
            threshold: LEARNING_THRESHOLDS?.AUTO_LEARN_MIN_SCORE || 70,
            willLearn: synthesisScore >= (LEARNING_THRESHOLDS?.AUTO_LEARN_MIN_SCORE || 70),
            reportsCount: validReports.length
        });

        try {
            const learningResult = await learnFromAnalysis({
                apiKey: geminiApiKey.value(),
                userId: user.uid,
                workspaceId: user.workspaceId || null,
                analysisType: 'csv_synthesis',
                analysisResult: parsed.data,
                inputContext: {
                    name: reports.map(r => r.file_name || 'report').join(', '),
                    reportCount: validReports.length,
                    synthesisType: 'multi-report',
                    dimensions: reports.map(r => r._meta?.dimension || 'unknown'),
                    avgInputScore: avgScore
                },
                score: synthesisScore || 0
            });

            logger.info("synthesis.learning.complete", {
                requestId,
                userId: user.uid,
                learnedPatterns: learningResult?.learned || 0,
                errors: learningResult?.errors
            });
        } catch (learnErr) {
            logger.error("synthesis.learning.failed", {
                requestId,
                userId: user.uid,
                error: learnErr.message,
                stack: learnErr.stack?.substring(0, 300)
            });
        }

        return res.status(200).json({
            ...parsed.data,
            _meta: responseMeta
        });

    } catch (e) {
        logger.error("synthesis.error", {
            requestId,
            error: e.message,
            stack: e.stack
        });
        return createErrorResponse(res, 500, "SYNTHESIS_ERROR", e.message);
    }
});

// Helper funkcija standartnovirzei
function calculateStdDev(values) {
    if (values.length < 2) return 0;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const squareDiffs = values.map(value => Math.pow(value - avg, 2));
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / values.length;
    return parseFloat(Math.sqrt(avgSquareDiff).toFixed(2));
}

// ============================================================================
// STREAMING SYNTHESIS ENDPOINT (Server-Sent Events)
// ============================================================================

const geminiSynthesizeReportStream = onRequest({
    timeoutSeconds: 300,
    memory: "1GiB",
    secrets: [geminiApiKey],
    cors: true
}, async (req, res) => {
    // Manually handle CORS if needed, or rely on cors: true option
    // Note: 'cors: true' applies to options requests automatically
    res.setHeader('Access-Control-Allow-Origin', '*'); // Ensure explicit header for SSE if simple cors true fails or if credentials needed

    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'POST');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.end();
        return;
    }

    const requestId = "syn_stream_" + Date.now();

    try {
        // SSE Setup
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const sendEvent = (event, data) => {
            res.write(`event: ${event}\n`);
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        };

        const inputData = readInput(req);

        // 2. Verify Firebase authentication token
        let user;
        try {
            user = await verifyAuth(req);
        } catch (authErr) {
            logger.warn("synthesis.stream.auth_failed", {
                requestId,
                error: authErr.message
            });
            sendEvent('error', { message: 'Unauthorized', code: 'AUTH_FAILED' });
            res.end();
            return;
        }

        const { reports, options = {} } = inputData || {};

        // 1. Validation
        sendEvent('progress', { stage: 'validating', percent: 5, details: 'Validating input reports' });

        if (!reports || !Array.isArray(reports) || reports.length < 2) {
            sendEvent('error', { message: 'Insufficient reports (min 2)' });
            res.end();
            return;
        }

        // 2. Quality Assessment
        sendEvent('progress', { stage: 'quality_assessment', percent: 15, details: 'Checking report quality' });
        const qualityAssessments = reports.map(assessReportQuality);
        const validReports = reports.filter((_, i) => qualityAssessments[i].isValid);

        if (validReports.length < 2) {
            sendEvent('error', { message: 'Too many low quality reports' });
            res.end();
            return;
        }

        // 3. Insight Clustering
        sendEvent('progress', { stage: 'clustering', percent: 30, details: 'Clustering insights across reports' });
        const clusters = clusterInsights(validReports);

        // 4. Contradiction Detection
        sendEvent('progress', { stage: 'contradictions', percent: 45, details: 'Detecting strategy conflicts' });
        const contradictions = detectContradictions(validReports);

        // 5. Confidence Calculation
        sendEvent('progress', { stage: 'analysis', percent: 60, details: 'Calculating statistical confidence' });
        const confidenceResult = calculateConfidenceScore(
            validReports,
            clusters,
            contradictions,
            qualityAssessments.filter((_, i) => validReports.includes(reports[i]))
        );

        // Prepare context
        const context = buildEnhancedContext(
            validReports,
            clusters,
            contradictions,
            qualityAssessments.filter((_, i) => validReports.includes(reports[i])),
            confidenceResult
        );

        // Determine prompt strategy
        const promptStrategy = confidenceResult.score >= 80 ? 'assertive' :
            confidenceResult.score >= 60 ? 'balanced' : 'conservative';

        const prompt = `
You are a Chief Marketing Strategist performing HIGH-QUALITY synthesis of ${validReports.length} analysis reports.

# SYNTHESIS CONFIDENCE: ${confidenceResult.score}/100 [${promptStrategy.toUpperCase()} STRATEGY]

# STATISTICAL OVERVIEW
- Score Range: ${Math.min(...validReports.map(r => r.integrated_score))}-${Math.max(...validReports.map(r => r.integrated_score))}
- Clusters Found: ${clusters.length}
- Contradictions: ${contradictions.length}

${context}

# OUTPUT FORMAT
Return valid JSON matching the analysis schema.
        `.trim();

        // 6. Gemini Core Generation
        sendEvent('progress', { stage: 'generating', percent: 75, details: 'Generating synthesis report' });

        const resultText = await callGeminiTextAnalysisWithFallback({
            apiKey: geminiApiKey.value(),
            prompt,
            temperature: 0.3,
            maxTokens: 8192,
            responseSchema: ANALYSIS_SCHEMA
        });

        // 7. Parsing
        sendEvent('progress', { stage: 'parsing', percent: 90, details: 'Validating output structure' });
        const parsed = safeParseJson(resultText);

        if (!parsed.ok) throw new Error("JSON Parse failed");

        // 8. Final Formatting & Metadata
        const outputQuality = assessReportQuality(parsed.data);

        const finalResponse = {
            ...parsed.data,
            _meta: {
                requestId,
                type: "synthesis_stream",
                processingTimeMs: Date.now() - parseInt(requestId.split('_')[2]),
                quality: {
                    outputScore: outputQuality.score,
                    confidenceScore: confidenceResult.score
                },
                insights: {
                    totalClusters: clusters.length,
                    contradictionsFound: contradictions.length
                }
            }
        };

        sendEvent('complete', finalResponse);
        res.end();

    } catch (e) {
        logger.error("synthesis.stream.error", { requestId, error: e.message });
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({ error: e.message })}\n\n`);
        res.end();
    }
});

/**
 * Detect industry and region from report signals
 */
function detectIndustryFromReports(reports) {
    const signals = {
        fileNames: reports.slice(0, 5).map(r => r.file_name || "").join(" "),
        conversionTypes: [],
        avgCpa: 0,
        avgRoas: 0,
        region: 'Global' // Default
    };

    // Calculate averages
    let totalCpa = 0;
    let count = 0;
    reports.forEach(r => {
        const cpa = parseFloat(String(r.key_metrics?.cpa || "0").replace(/[^0-9.]/g, ""));
        if (cpa > 0) {
            totalCpa += cpa;
            count++;
        }
    });
    signals.avgCpa = count > 0 ? totalCpa / count : 0;

    // Detect likely industry based on CPA
    let industry = 'generic';
    let confidence = 'low';

    // Heuristics
    if (signals.fileNames.match(/construction|plumb|roof|electric/i)) {
        industry = 'home_services';
        confidence = 'high';
    } else if (signals.fileNames.match(/shop|store|ecom|retail|fashion/i)) {
        industry = 'ecommerce';
        confidence = 'high';
    } else if (signals.avgCpa > 80) {
        industry = 'saas'; // High CPA usually B2B/SaaS
        confidence = 'medium';
    } else if (signals.avgCpa > 30) {
        industry = 'professional_services';
        confidence = 'medium';
    } else if (signals.avgCpa < 15 && signals.avgCpa > 0) {
        industry = 'ecommerce'; // Low CPA often ecom
        confidence = 'low';
    }

    // Detect Region
    if (signals.fileNames.match(/lv|latvia|riga/i)) {
        signals.region = 'Latvia';
    } else if (signals.fileNames.match(/ee|estonia/i)) {
        signals.region = 'Estonia';
    } else if (signals.fileNames.match(/lt|lithuania/i)) {
        signals.region = 'Lithuania';
    }

    return {
        industry,
        confidence,
        signals
    };
}

module.exports = {
    geminiSynthesizeReport,
    geminiSynthesizeReportStream
};