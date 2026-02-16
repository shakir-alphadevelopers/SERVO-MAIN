import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { storage } from '@/services/core/firebase';

export async function uploadCampaignThumbnail(
    workspaceId: string,
    campaignId: string,
    file: File
): Promise<string> {
    if (!file.type.startsWith('image/')) {
        throw new Error('Thumbnail must be an image');
    }

    if (file.size > 2 * 1024 * 1024) { // 2MB limit for thumbnails
        throw new Error('Thumbnail must be under 2MB');
    }

    const storagePath = `workspaces/${workspaceId}/campaigns/${campaignId}/thumbnail`;
    const storageRef = ref(storage, storagePath);

    // Upload (overwrite existing)
    const snapshot = await uploadBytesResumable(storageRef, file);
    const url = await getDownloadURL(snapshot.ref);

    return url;
}
