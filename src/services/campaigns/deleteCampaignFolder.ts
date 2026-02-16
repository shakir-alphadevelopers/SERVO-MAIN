import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign } from '@/types/campaign';

export async function deleteCampaignFolder(
    workspaceId: string,
    campaignId: string,
    folderId: string,
    type: 'brief' | 'reference' | 'deliverable'
): Promise<void> {
    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);
    const snapshot = await getDoc(campaignRef);

    if (!snapshot.exists()) throw new Error('Campaign not found');

    const campaign = snapshot.data() as Campaign;

    // 1. Remove folder from 'folders' array
    const updatedFolders = (campaign.folders || []).filter(f => f.id !== folderId);

    // 2. Remove folderId from files (Move to root)
    let targetArrayName: 'briefs' | 'references' | 'deliverables';
    switch (type) {
        case 'brief': targetArrayName = 'briefs'; break;
        case 'reference': targetArrayName = 'references'; break;
        case 'deliverable': targetArrayName = 'deliverables'; break;
        default: throw new Error('Invalid type');
    }

    const filesArray = campaign.files?.[targetArrayName] || [];
    const updatedFiles = filesArray.map(f => {
        if (f.folderId === folderId) {
            // Remove folderId (undefined is not JSON compatible usually in Firestore if explicit, 
            // but mapped objects usually omit undefined fields. 
            // Ideally destructuring:
            const { folderId, ...rest } = f;
            return rest;
        }
        return f;
    });

    await updateDoc(campaignRef, {
        folders: updatedFolders,
        [`files.${targetArrayName}`]: updatedFiles
    });
}
