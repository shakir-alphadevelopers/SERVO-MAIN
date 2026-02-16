import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { ABTest } from '@/types';

export async function getABTest(
    workspaceId: string,
    testId: string
): Promise<ABTest | null> {

    const testRef = doc(db, `workspaces/${workspaceId}/ab-tests/${testId}`);
    const snapshot = await getDoc(testRef);

    if (!snapshot.exists()) {
        return null;
    }

    const data = snapshot.data();
    return {
        id: snapshot.id,
        ...data,
        dateRange: {
            startDate: data.dateRange.startDate.toDate(),
            endDate: data.dateRange.endDate.toDate()
        },
        createdAt: data.createdAt?.toDate(),
        startedAt: data.startedAt?.toDate(),
        completedAt: data.completedAt?.toDate()
    } as ABTest;
}
