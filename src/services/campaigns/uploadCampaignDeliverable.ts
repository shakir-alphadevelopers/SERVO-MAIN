import { ref, uploadBytesResumable, getDownloadURL, deleteObject, UploadTask } from 'firebase/storage';
import { doc, updateDoc, arrayUnion, increment } from 'firebase/firestore';
import { storage, db } from '@/services/core/firebase';
import { CampaignFile } from '@/types/campaign';

const MAX_ZIP_SIZE = 50 * 1024 * 1024; // 50MB

function sanitizeFileName(fileName: string, maxLength = 100): string {
    // Remove special chars, keep alphanumeric, dots, dashes, underscores
    const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

    // Limit length while preserving extension
    if (sanitized.length > maxLength) {
        const ext = sanitized.split('.').pop() || '';
        const nameWithoutExt = sanitized.slice(0, sanitized.length - ext.length - 1);
        return nameWithoutExt.slice(0, maxLength - ext.length - 1) + '.' + ext;
    }

    return sanitized;
}

export function uploadCampaignDeliverable(
    workspaceId: string,
    campaignId: string,
    file: File,
    userId: string,
    onProgress?: (progress: number) => void
): { task: UploadTask; promise: Promise<CampaignFile> } {

    // 1. Validate file
    console.log('DeliverableUpload Debug:', { workspaceId, campaignId, userId, fileName: file.name, fileSize: file.size });

    // Validate file type (ZIP or Images)
    const isZip =
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed' ||
        file.name.toLowerCase().endsWith('.zip');

    const isImage = file.type.startsWith('image/');

    if (!isZip && !isImage) {
        throw new Error('Only ZIP files and Images are accepted for deliverables');
    }

    if (file.size > MAX_ZIP_SIZE) {
        throw new Error('File size exceeds 50MB limit.');
    }

    // 2. Generate unique file ID and storage path
    const fileId = `${Date.now()}_${sanitizeFileName(file.name)}`;
    const storagePath = `workspaces/${workspaceId}/campaigns/${campaignId}/deliverables/${fileId}`;
    const storageRef = ref(storage, storagePath);

    // 3. Upload file with progress tracking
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
                    reject(new Error('Upload failed. Please check your connection and try again.'));
                }
            },
            async () => {
                try {
                    // 4. Get download URL
                    const url = await getDownloadURL(uploadTask.snapshot.ref);

                    // 5. Create file metadata
                    const fileMetadata: CampaignFile = {
                        id: fileId,
                        name: file.name,
                        url,
                        storagePath,
                        type: 'deliverable',
                        mimeType: file.type || 'application/zip',
                        size: file.size,
                        uploadedAt: new Date(),
                        uploadedBy: userId
                    };

                    // 6. Update Firestore
                    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

                    // Simple object conversion
                    const firestoreFile = JSON.parse(JSON.stringify(fileMetadata));

                    await updateDoc(campaignRef, {
                        'files.deliverables': arrayUnion(firestoreFile),
                        'counts.deliverables': increment(1)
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
