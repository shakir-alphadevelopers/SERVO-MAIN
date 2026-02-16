import { ref, uploadBytesResumable, getDownloadURL, deleteObject, UploadTask } from 'firebase/storage';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { storage, db } from '@/services/core/firebase';
import { CampaignFile } from '@/types/campaign';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function sanitizeFileName(fileName: string, maxLength = 100): string {
    const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    if (sanitized.length > maxLength) {
        const ext = sanitized.split('.').pop() || '';
        const nameWithoutExt = sanitized.slice(0, sanitized.length - ext.length - 1);
        return nameWithoutExt.slice(0, maxLength - ext.length - 1) + '.' + ext;
    }
    return sanitized;
}

export function uploadCampaignAsset(
    workspaceId: string,
    campaignId: string,
    file: File,
    type: 'reference',
    userId: string,
    onProgress?: (progress: number) => void
): { task: UploadTask; promise: Promise<CampaignFile> } {

    // 1. Validate file
    console.log('AssetUpload Debug:', { workspaceId, campaignId, userId, fileName: file.name });

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        throw new Error('Only JPG, PNG, and WebP images are accepted');
    }

    if (file.size > MAX_IMAGE_SIZE) {
        throw new Error('Image exceeds 5MB. Please resize or compress');
    }

    // 2. Generate storage path
    const fileId = `${Date.now()}_${sanitizeFileName(file.name)}`;
    const storagePath = `workspaces/${workspaceId}/campaigns/${campaignId}/${type}s/${fileId}`;
    const storageRef = ref(storage, storagePath);

    // 3. Upload with progress
    const uploadTask = uploadBytesResumable(storageRef, file);

    const promise = new Promise<CampaignFile>((resolve, reject) => {
        uploadTask.on(
            'state_changed',
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                onProgress?.(progress);
            },
            (error) => {
                if (error.code === 'storage/canceled') {
                    reject(new Error('Upload canceled'));
                } else {
                    console.error('Upload error:', error);
                    reject(new Error('Upload failed. Please try again.'));
                }
            },
            async () => {
                try {
                    const url = await getDownloadURL(uploadTask.snapshot.ref);

                    const fileMetadata: CampaignFile = {
                        id: fileId,
                        name: file.name,
                        url,
                        storagePath,
                        type,
                        mimeType: file.type,
                        size: file.size,
                        uploadedAt: new Date(),
                        uploadedBy: userId
                    };

                    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

                    // Simple object conversion
                    const firestoreFile = JSON.parse(JSON.stringify(fileMetadata));

                    await updateDoc(campaignRef, {
                        [`files.${type}s`]: arrayUnion(firestoreFile)
                    });

                    resolve(fileMetadata);
                } catch (error) {
                    // ROLLBACK
                    console.error('Firestore update failed, rolling back storage...', error);
                    try {
                        await deleteObject(uploadTask.snapshot.ref);
                    } catch (rollbackError) {
                        console.error('Rollback failed:', rollbackError);
                    }
                    reject(error);
                }
            }
        );
    });

    return { task: uploadTask, promise };
}
