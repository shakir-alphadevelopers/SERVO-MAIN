import { useState, useEffect, useCallback } from 'react';
import { StorageService, GuidelineDocument, DocumentCategory } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { toast } from 'sonner';

export type { GuidelineDocument, DocumentCategory };

export function useBrandGuidelines() {
    const { workspaceId } = useWorkspace();

    const [documents, setDocuments] = useState<GuidelineDocument[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

    // Load documents on mount
    useEffect(() => {
        if (workspaceId) {
            loadDocuments();
        }
    }, [workspaceId]);

    const loadDocuments = useCallback(async () => {
        if (!workspaceId) return;
        setIsLoading(true);
        setError(null);

        try {
            const manifest = await StorageService.getGuidelinesManifest(workspaceId);
            setDocuments(manifest.documents || []);
        } catch (err: any) {
            console.warn('Failed to load guidelines:', err);
            // Don't show error to user immediately on load failure (might just be empty)
            // but here we catch empty in service usually.
        } finally {
            setIsLoading(false);
        }
    }, [workspaceId]);

    const uploadDocument = async (file: File, definedCategory?: DocumentCategory) => {
        if (!workspaceId) return;

        setIsUploading(true);
        setError(null);
        setUploadProgress(0);

        try {
            // Auto-categorize if not provided
            let category = definedCategory;
            if (!category) {
                const lowerName = file.name.toLowerCase();
                const lowerType = file.type.toLowerCase();

                if (lowerName.includes('guideline') || lowerName.includes('brand_book')) {
                    category = 'brand_guidelines';
                } else if (lowerName.includes('tone') || lowerName.includes('voice')) {
                    category = 'tone_of_voice';
                } else if (lowerName.includes('messaging')) {
                    category = 'messaging_guide';
                } else if (lowerType.startsWith('image/')) {
                    category = 'visual_examples';
                } else {
                    category = 'other'; // default
                }
            }

            // Simulate progress
            const progressInterval = setInterval(() => {
                setUploadProgress(prev => Math.min(prev + 10, 90));
            }, 100);

            // Upload to Storage
            await StorageService.uploadBrandGuideline(workspaceId, file, category);

            clearInterval(progressInterval);
            setUploadProgress(100);

            // Reload documents
            await loadDocuments();

            toast.success(`Uploaded: ${file.name}`);
            setTimeout(() => setUploadProgress(0), 500);

        } catch (err: any) {
            const errorMessage = err.message || 'Upload failed';
            setError(errorMessage);
            toast.error(`Failed to upload: ${errorMessage}`);
        } finally {
            setIsUploading(false);
        }
    };

    const deleteDocument = async (documentId: string) => {
        if (!workspaceId) return;
        try {
            await StorageService.deleteGuidelineDocument(workspaceId, documentId);

            // Optimistic update
            setDocuments(prev => prev.filter(doc => doc.id !== documentId));

            toast.success('Document deleted');
        } catch (err: any) {
            const errorMessage = err.message || 'Delete failed';
            toast.error(`Failed to delete: ${errorMessage}`);
        }
    };

    const downloadDocument = (documentId: string, url: string) => {
        const doc = documents.find(d => d.id === documentId);
        if (!doc) return;

        const link = document.createElement('a');
        link.href = url;
        link.download = doc.original_name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast.success('Download started');
    };

    return {
        documents,
        isLoading,
        isUploading,
        uploadProgress,
        error,
        uploadDocument,
        deleteDocument,
        downloadDocument,
        refreshDocuments: loadDocuments
    };
}
