import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { ABTest, ABTestStatus, CreateABTestInput } from '@/types';
import { getCreative } from '@/services/creatives/getCreatives';

export async function createABTest(
    workspaceId: string,
    userId: string,
    input: CreateABTestInput
): Promise<ABTest> {

    // 1. Fetch creative details for variants
    const [creativeA, creativeB] = await Promise.all([
        getCreative(workspaceId, input.variantAId),
        getCreative(workspaceId, input.variantBId)
    ]);

    if (!creativeA || !creativeB) {
        throw new Error('One or both creatives not found');
    }

    // 2. Generate test ID
    const testRef = doc(collection(db, `workspaces/${workspaceId}/ab-tests`));
    const testId = testRef.id;

    // 3. Build test object
    // Note: We cast to ABTest partially because 'createdAt' etc will be timestamps in firestore
    const testData = {
        workspaceId,
        campaignId: input.campaignId,
        name: input.name.trim(),
        description: input.description?.trim(),
        variants: {
            variantA: {
                creativeId: creativeA.id,
                name: creativeA.name,
                thumbnail: creativeA.thumbnail,
                dimensions: creativeA.dimensions,
                currentPerformance: {
                    ctr: creativeA.performance?.ctr,
                    conversions: creativeA.performance?.conversions
                }
            },
            variantB: {
                creativeId: creativeB.id,
                name: creativeB.name,
                thumbnail: creativeB.thumbnail,
                dimensions: creativeB.dimensions,
                currentPerformance: {
                    ctr: creativeB.performance?.ctr,
                    conversions: creativeB.performance?.conversions
                }
            }
        },
        metric: input.metric,
        dateRange: {
            startDate: input.startDate,
            endDate: input.endDate
        },
        status: ABTestStatus.RUNNING,  // Start immediately or DRAFT based on requirement? Plan said RUNNING.
        createdBy: userId,
        createdAt: serverTimestamp(),
        startedAt: serverTimestamp() // If running immediately
    };

    // 4. Save to Firestore
    await setDoc(testRef, testData);

    // 5. Return local object
    return {
        id: testId,
        ...testData,
        dateRange: { startDate: input.startDate, endDate: input.endDate }, // Ensure consistency
        createdAt: new Date(),
        startedAt: new Date(),
        // Types might mismatch serverTimestamp vs Date, but for return value we want Date.
    } as unknown as ABTest;
}
