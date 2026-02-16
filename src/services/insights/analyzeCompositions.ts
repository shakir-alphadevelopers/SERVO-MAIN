
import { CreativeMetadata, CompositionInsight } from "@/types/insights";

export async function analyzeCompositions(
    creatives: CreativeMetadata[]
): Promise<CompositionInsight[]> {

    const compositionMap = new Map<string, {
        totalCTR: number;
        testCount: number;
        wins: number;
        bestExample: { id: string; ctr: number; thumbnail: string };
    }>();

    creatives.forEach(creative => {
        const composition = creative.visual_dna.composition;
        if (!composition) return;

        const ctr = creative.performance.ctr || 0;
        const isWinner = creative.performance.status === 'winning';

        if (!compositionMap.has(composition)) {
            compositionMap.set(composition, {
                totalCTR: 0,
                testCount: 0,
                wins: 0,
                bestExample: { id: '', ctr: -1, thumbnail: '' }
            });
        }

        const data = compositionMap.get(composition)!;
        data.totalCTR += ctr;
        data.testCount += 1;
        if (isWinner) data.wins += 1;

        // Track best example
        if (ctr > data.bestExample.ctr) {
            // Construct thumbnail URL (Assuming accessible via public access or ensuring component handles token)
            // Here we assume standard path convention if 'image_url' not present on metadata directly?
            // Actually CreativeMetadata usually doesn't have the URL field, we might need to derive it or pass it.
            // For now, we will construct a storage path placeholder or assume the UI resolves it.
            // Wait, let's look at `CreativeMetadata` again in types/insights.ts.
            // It has `id`. We'll just pass the ID and let the UI resolve the image via `useCreativeURL` hook or similar.
            // Wait, `CompositionInsight` expects `exampleThumbnail`.
            // Let's assume we can construct a path or get it from metadata if we expand metadata type.
            // For now, let's use a placeholder.

            data.bestExample = {
                id: creative.id,
                ctr: ctr,
                thumbnail: `creatives/${creative.id}` // Placeholder for UI to resolve
            };
        }
    });

    const insights: CompositionInsight[] = Array.from(compositionMap.entries())
        .map(([type, data]) => ({
            type,
            avgCTR: data.testCount > 0 ? (data.totalCTR / data.testCount) : 0,
            winRate: data.testCount > 0 ? (data.wins / data.testCount) : 0,
            testCount: data.testCount,
            exampleCreativeId: data.bestExample.id,
            exampleThumbnail: data.bestExample.thumbnail
        }))
        .sort((a, b) => b.winRate - a.winRate)
        .slice(0, 6); // Top 6 compositions

    return insights;
}
