import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { ABTestStatus } from '@/types';

export async function updateABTestStatus(
    workspaceId: string,
    testId: string,
    status: ABTestStatus
): Promise<void> {

    const testRef = doc(db, `workspaces/${workspaceId}/ab-tests/${testId}`);

    const updates: any = {
        status,
        updatedAt: serverTimestamp()
    };

    if (status === ABTestStatus.COMPLETED) {
        updates.completedAt = serverTimestamp();
    }

    await updateDoc(testRef, updates);
}
