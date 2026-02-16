import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { CampaignFolder } from '@/types/campaign';

export async function createCampaignFolder(
    workspaceId: string,
    campaignId: string,
    name: string,
    type: 'brief' | 'reference' | 'deliverable'
): Promise<CampaignFolder> {
    const folderId = crypto.randomUUID();

    const newFolder: CampaignFolder = {
        id: folderId,
        name,
        createdAt: new Date(),
        type
    };

    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

    // Flatten helper for Firestore since we can't store Date directly in arrayUnion easily without conversion usually,
    // but Firestore client SDK handles Date objects in arrays fine.
    await updateDoc(campaignRef, {
        folders: arrayUnion(newFolder)
    });

    return newFolder;
}
