import { ref, uploadBytesResumable, getDownloadURL, deleteObject, UploadTask } from 'firebase/storage';
import { doc, updateDoc, arrayUnion, increment } from 'firebase/firestore';
import { storage, db } from '@/services/core/firebase';
import { CampaignFile } from '@/types/campaign';

const MAX_PDF_SIZE = 10 * 1024 * 1024; // 10MB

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

export function uploadCampaignBrief(
    workspaceId: string,
    campaignId: string,
    file: File,
    userId: string,
    onProgress?: (progress: number) => void
): { task: UploadTask; promise: Promise<CampaignFile> } {

    // 1. Validate file
    console.log('BriefUpload Debug:', { workspaceId, campaignId, userId, fileName: file.name, fileSize: file.size });

    const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
        'text/plain',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation' // pptx
    ];

    // Some browsers might not detect mime type for older office files correctly, so checking extension is also good practice
    // but for security we usually stick to mime types or check both. For now, strict mime check logic:

    if (!allowedTypes.includes(file.type) && !file.name.match(/\.(doc|docx|txt|pdf|ppt|pptx)$/i)) {
        throw new Error('Invalid file format. Accepted: PDF, Word (DOC/DOCX), PowerPoint (PPT/PPTX), Text');
    }

    if (file.size > MAX_PDF_SIZE) {
        throw new Error('File size exceeds 10MB limit. Please compress or choose a smaller file.');
    }

    // 2. Generate unique file ID and storage path
    const fileId = `${Date.now()}_${sanitizeFileName(file.name)}`;
    const storagePath = `workspaces/${workspaceId}/campaigns/${campaignId}/brief/${fileId}`;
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
                        name: file.name, // Keep original name for display, sanitize for ID
                        url,
                        storagePath,
                        type: 'brief',
                        mimeType: file.type,
                        size: file.size,
                        uploadedAt: new Date(),
                        uploadedBy: userId
                    };

                    // 6. Update Firestore
                    const campaignRef = doc(db, `workspaces/${workspaceId}/campaigns/${campaignId}`);

                    // Simple object conversion to avoid strict type error with custom objects
                    const firestoreFile = JSON.parse(JSON.stringify(fileMetadata));

                    await updateDoc(campaignRef, {
                        'files.briefs': arrayUnion(firestoreFile),
                        'counts.briefs': increment(1)
                    });

                    resolve(fileMetadata);
                } catch (error) {
                    // ROLLBACK: Delete uploaded file if Firestore update fails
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
