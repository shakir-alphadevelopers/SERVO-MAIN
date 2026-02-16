import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign } from '@/types';

export async function getCampaign(
    workspaceId: string,
    campaignId: string
): Promise<Campaign | null> {
    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);
    const snapshot = await getDoc(campaignRef);

    if (!snapshot.exists()) {
        return null;
    }

    const data = snapshot.data();
    return {
        id: snapshot.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt)
    } as Campaign;
}
