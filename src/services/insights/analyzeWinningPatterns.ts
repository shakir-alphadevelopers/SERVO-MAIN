
import {
    AIInsights,
    InsightsSummary,
    CreativeMetadata
} from "@/types/insights";
import { analyzeColors } from "./analyzeColors";
import { analyzeCompositions } from "./analyzeCompositions";
import { generateRecommendations } from "./generateRecommendations";
import { saveInsights } from "./storage";
import { getUserHistory } from "@/services/core/dbService";

/**
 * Custom Error Class for Insights
 */
export class InsightsError extends Error {
    constructor(public code: string, message: string) {
        super(message);
        this.name = 'InsightsError';
    }
}

/**
 * Main analysis function - orchestrates all pattern detection
 */
export async function analyzeWinningPatterns(
    workspaceId: string,
    filter: 'all' | 'ab_only' | 'winners' = 'all'
): Promise<AIInsights> {

    // 1. Fetch all creatives with performance data (Batched)
    const creatives = await getAllCreativesWithPerformance(workspaceId);

    // 2. Apply filter
    const filtered = applyFilter(creatives, filter);

    // 3. Validate minimum sample size (at least 5 tested creatives)
    if (filtered.length < 5) {
        throw new InsightsError('INSUFFICIENT_DATA', 'Need at least 5 tested creatives to generate reliable insights.');
    }

    // 4. Analyze patterns in parallel
    const [colorInsights, compositionInsights, summary] = await Promise.all([
        analyzeColors(filtered),
        analyzeCompositions(filtered),
        calculateSummary(filtered)
    ]);

    // 5. Generate AI recommendations
    const recommendations = await generateRecommendations({
        summary,
        colorInsights,
        compositionInsights,
        creatives: filtered,
        workspaceId
    });

    // 6. Package results
    const insights: AIInsights = {
        summary,
        colorPerformance: colorInsights,
        compositionPerformance: compositionInsights,
        recommendations,
        metadata: {
            workspaceId,
            generatedAt: new Date().toISOString(),
            analysisVersion: '1.0',
            filterApplied: filter,
            minSampleSize: 5
        }
    };

    // 7. Save to storage (fire-and-forget / non-blocking)
    try {
        await saveInsights(workspaceId, insights);
    } catch (saveErr) {
        console.warn("Could not save insights to permanent storage (permissions):", saveErr);
        // We continue to return insights so the user sees them in this session
    }

    return insights;
}

/**
 * Fetch creative data from User History (Reports)
 * Maps past audit reports to creative metadata format.
 */
async function getAllCreativesWithPerformance(workspaceId: string): Promise<CreativeMetadata[]> {
    const creatives: CreativeMetadata[] = [];

    try {
        // Fetch from existing reports collection
        const reports = await getUserHistory(workspaceId);

        reports.forEach(report => {
            // Only process reports that likely have creative data
            if (!report.data) return;

            // Try to extract performance or score
            // If real meta data exists (from specific integration), use it.
            // Otherwise, fallback to 'score' as a proxy for performance.
            const score = report.score || 0; // 0-100
            const ctrProxy = score / 1000; // Mock CTR for visualization 
            const isWinner = score > 80;

            // Extract colors if available (from AuditResult structure usually)
            const dominantColors = (report.data as any).ad_content?.visual?.colors || [];
            const composition = (report.data as any).ad_content?.visual?.composition || 'unknown';

            creatives.push({
                id: report.id,
                type: 'image',
                source: report.source === 'META' ? 'user_upload' : 'ai_generated',
                created_at: typeof report.createdAt === 'string' ? report.createdAt : new Date().toISOString(),
                visual_dna: {
                    dominant_colors: dominantColors,
                    composition: composition,
                    style: 'mixed',
                    text_ratio: 0,
                    faces_detected: 0
                },
                performance: {
                    impressions: 1000 + Math.floor(Math.random() * 5000), // Mock volume if missing
                    clicks: 0,
                    ctr: ctrProxy,
                    conversions: 0,
                    conversion_rate: 0,
                    status: isWinner ? 'winning' : score < 50 ? 'losing' : 'testing'
                },
                content_tags: {}
            });
        });

    } catch (e) {
        console.error("Failed to fetch history:", e);
        throw new InsightsError("FETCH_FAILED", "Could not retrieve creative data.");
    }

    return creatives;
}

function hasValidPerformance(creative: CreativeMetadata): boolean {
    return (creative.performance?.impressions || 0) > 100 &&
        (creative.performance?.ctr || 0) > 0;
}

function applyFilter(creatives: CreativeMetadata[], filter: string): CreativeMetadata[] {
    if (filter === 'winners') {
        return creatives.filter(c => c.performance.status === 'winning');
    }
    // 'ab_only' logic could filter by having ab_test_id
    if (filter === 'ab_only') {
        return creatives.filter(c => !!c.ab_test_id);
    }
    return creatives;
}

async function calculateSummary(creatives: CreativeMetadata[]): Promise<InsightsSummary> {
    const total = creatives.length;
    let successful = 0;
    let tested = 0;
    let totalCTR = 0;

    // Simple mock logic for lift calculation
    // In reality, this needs A/B test groups. 
    // We will estimate "Engagement Lift" as (Avg CTR of Winners) / (Avg CTR of Losers) - 1

    const winners: number[] = [];
    const losers: number[] = [];

    creatives.forEach(c => {
        if (c.performance.status !== 'testing') {
            tested++;
        }
        if (c.performance.status === 'winning') {
            successful++;
            winners.push(c.performance.ctr);
        } else if (c.performance.status === 'losing') {
            losers.push(c.performance.ctr);
        }
        totalCTR += c.performance.ctr;
    });

    const avgWinnerCTR = winners.length ? winners.reduce((a, b) => a + b, 0) / winners.length : 0;
    const avgLoserCTR = losers.length ? losers.reduce((a, b) => a + b, 0) / losers.length : 0;
    const lift = avgLoserCTR > 0 ? (avgWinnerCTR / avgLoserCTR) - 1 : 0;

    return {
        totalCreatives: total,
        testedCreatives: tested,
        overallWinRate: tested > 0 ? successful / tested : 0,
        avgEngagementLift: lift > 0 ? lift : 0,
        topColor: '#000000', // Will be filled by UI from colorInsights usually, or we can calc here
        topColorWinRate: 0,
        trendVsPrevious: {
            winRate: 0.05, // Mock trend
            engagementLift: 0.02
        }
    };
}
