import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign, CampaignFile } from '@/types/campaign';

export async function moveFilesToFolder(
    workspaceId: string,
    campaignId: string,
    fileIds: string[],
    folderId: string,
    type: 'brief' | 'reference' | 'deliverable'
): Promise<void> {
    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);
    const snapshot = await getDoc(campaignRef);

    if (!snapshot.exists()) throw new Error('Campaign not found');

    const campaign = snapshot.data() as Campaign;

    // We need to update the specific file array (e.g. files.briefs)
    // Firestore array updates are tricky for modifying elements. 
    // We have to read, modify, write.

    let targetArrayName: 'briefs' | 'references' | 'deliverables';
    switch (type) {
        case 'brief': targetArrayName = 'briefs'; break;
        case 'reference': targetArrayName = 'references'; break;
        case 'deliverable': targetArrayName = 'deliverables'; break;
        default: throw new Error('Invalid type');
    }

    const filesArray = campaign.files?.[targetArrayName] || [];
    const updatedFiles = filesArray.map(f => {
        if (fileIds.includes(f.id)) {
            return { ...f, folderId };
        }
        return f;
    });

    await updateDoc(campaignRef, {
        [`files.${targetArrayName}`]: updatedFiles
    });
}
