
import { CreativeMetadata, ColorInsight } from "@/types/insights";

export async function analyzeColors(
    creatives: CreativeMetadata[]
): Promise<ColorInsight[]> {

    // Build a map of color -> performance data
    const colorMap = new Map<string, {
        totalCTR: number;
        totalImpressions: number;
        testCount: number;
        wins: number;
    }>();

    creatives.forEach(creative => {
        const colors = creative.visual_dna.dominant_colors || [];
        const ctr = creative.performance.ctr || 0;
        const impressions = creative.performance.impressions || 0;
        const isWinner = creative.performance.status === 'winning';

        // De-duplicate colors per creative to avoid skewing testCount
        const uniqueColors = Array.from(new Set(colors));

        uniqueColors.forEach(hex => {
            if (!colorMap.has(hex)) {
                colorMap.set(hex, {
                    totalCTR: 0,
                    totalImpressions: 0,
                    testCount: 0,
                    wins: 0
                });
            }

            const data = colorMap.get(hex)!;
            data.totalCTR += ctr;
            data.totalImpressions += impressions;
            data.testCount += 1;
            if (isWinner) data.wins += 1;
        });
    });

    // Convert to array and calculate metrics
    const insights: ColorInsight[] = Array.from(colorMap.entries())
        .map(([hex, data]) => ({
            hex,
            name: hex, // Placeholder name
            avgCTR: data.testCount > 0 ? (data.totalCTR / data.testCount) : 0,
            winRate: data.testCount > 0 ? (data.wins / data.testCount) : 0,
            testCount: data.testCount,
            totalImpressions: data.totalImpressions,
            confidence: calculateConfidence(data.testCount)
        }))
        .filter(item => item.testCount >= 2) // Filter out single-occurrence colors noise
        .sort((a, b) => b.winRate - a.winRate)
        .slice(0, 8); // Top 8 colors

    return insights;
}

function calculateConfidence(testCount: number): 'low' | 'medium' | 'high' {
    if (testCount >= 10) return 'high';
    if (testCount >= 5) return 'medium';
    return 'low';
}
