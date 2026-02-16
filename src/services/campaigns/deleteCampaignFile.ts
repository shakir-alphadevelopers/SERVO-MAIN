import { ref, deleteObject } from 'firebase/storage';
import { doc, updateDoc, arrayRemove, increment } from 'firebase/firestore';
import { storage, db } from '@/services/core/firebase';
import { CampaignFile } from '@/types/campaign';

export async function deleteCampaignFile(
    workspaceId: string,
    campaignId: string,
    file: CampaignFile
): Promise<void> {

    try {
        // 1. Delete from Storage
        const storageRef = ref(storage, file.storagePath);
        try {
            await deleteObject(storageRef);
        } catch (storageError: any) {
            // Ignore if object not found (already deleted), proceed to cleanup Firestore
            if (storageError.code !== 'storage/object-not-found') {
                throw storageError;
            }
            console.warn('File not found in storage, cleaning up Firestore metadata only.');
        }

        // 2. Update Firestore
        const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

        // Determine field path based on file type
        let fieldPath = 'files.references'; // Default fallback
        if (file.type === 'brief') fieldPath = 'files.briefs';
        if (file.type === 'deliverable') fieldPath = 'files.deliverables';

        // NOTE: arrayRemove relies on exact object equality or field checking.
        // If file object properties exactly match what's in Firestore, this works.
        // We use JSON parse/stringify in upload to avoid class instance issues.
        // Here we trust the 'file' object comes from the UI which came from Firestore.

        const updates: any = {
            [fieldPath]: arrayRemove(file)
        };

        // Decrement counts
        if (file.type === 'brief') {
            updates['counts.briefs'] = increment(-1);
        } else if (file.type === 'deliverable') {
            updates['counts.deliverables'] = increment(-1);
        }
        // References don't have a count in the current model? Let's check campaign.ts type.
        // counts has: briefs, assets, deliverables, comments. 'assets' usually maps to references/creative assets.
        // If 'reference' maps to 'assets', we should decrement that too.
        if (file.type === 'reference') {
            updates['counts.assets'] = increment(-1);
        }

        await updateDoc(campaignRef, updates);

    } catch (error) {
        console.error('Delete error:', error);
        throw new Error('Failed to delete file. Please try again.');
    }
}
