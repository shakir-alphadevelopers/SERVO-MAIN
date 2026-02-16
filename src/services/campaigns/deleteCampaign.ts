import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '@/services/core/firebase';

export async function deleteCampaign(
    workspaceId: string,
    campaignId: string
): Promise<void> {
    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);
    await deleteDoc(campaignRef);

    // Note: Deep deletion of sub-collections or related storage assets 
    // needs to be handled via Cloud Functions or recursive deletion in Phase 13.
}
