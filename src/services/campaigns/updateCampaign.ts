import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { UpdateCampaignInput } from '@/types';

export async function updateCampaign(
    workspaceId: string,
    campaignId: string,
    updates: UpdateCampaignInput
): Promise<void> {
    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

    await updateDoc(campaignRef, {
        ...updates,
        updatedAt: serverTimestamp()
    });
}
