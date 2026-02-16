
import { db } from "@/services/core/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { AIInsights } from "@/types/insights";

/**
 * Save insights to Firestore (collection: analysis_results)
 * ID format: `insights_${workspaceId}`
 */
export async function saveInsights(
    workspaceId: string,
    insights: AIInsights
): Promise<void> {
    const docId = `insights_${workspaceId}`;
    const docRef = doc(db, "analysis_results", docId);

    try {
        await setDoc(docRef, {
            ...insights,
            userId: workspaceId, // consistency
            type: 'AI_INSIGHTS',
            updatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Failed to save insights to firestore", error);
        throw error;
    }
}

/**
 * Retrieve insights from Firestore
 */
export async function getAIInsights(
    workspaceId: string
): Promise<AIInsights | null> {
    const docId = `insights_${workspaceId}`;
    const docRef = doc(db, "analysis_results", docId);

    try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
            return snap.data() as AIInsights;
        }
        return null;
    } catch (error) {
        console.warn('Error fetching insights from firestore:', error);
        return null;
    }
}
