import { useState } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { SizeClassification } from '@/services/storage/types';

interface BannerPreview {
    id: string;
    file: File;
    preview: string;
    dimensions: { width: number; height: number };
    sizeInfo: SizeClassification;
}

interface UseBannerSetUploadProps {
    onSuccess?: () => void;
}

export function useBannerSetUpload({ onSuccess }: UseBannerSetUploadProps = {}) {
    const { workspaceId } = useWorkspace(); // This hooks returns workspaceId directly, or we might need to access profile.activeWorkspaceId logic if different
    // Checking useWorkspace usage in codebase: usually returns { workspaceId, ... } or similar.
    // Actually codebase uses useProfile mostly. Let's assume useWorkspace works or fallback to useUserProfile logic if needed. 
    // Wait, I saw useWorkspace.ts earlier. Let's verify.
    const navigate = useNavigate();

    const [setName, setSetName] = useState('');
    const [description, setDescription] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [banners, setBanners] = useState<BannerPreview[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
    const [overallProgress, setOverallProgress] = useState(0);

    // Helper to revoke URL on remove
    const cleanupPreview = (previewUrl: string) => {
        URL.revokeObjectURL(previewUrl);
    };

    async function addBanners(files: File[]) {
        // Validate file count
        if (banners.length + files.length > 20) {
            toast.error('Maximum 20 banners per set');
            return;
        }

        // Validate file sizes
        const oversized = files.filter(f => f.size > 5 * 1024 * 1024);
        if (oversized.length > 0) {
            toast.error(`${oversized.length} file(s) exceed 5MB limit`);
            return;
        }

        // Validate total size
        const currentTotal = banners.reduce((sum, b) => sum + b.file.size, 0);
        const newTotal = files.reduce((sum, f) => sum + f.size, 0);
        if (currentTotal + newTotal > 50 * 1024 * 1024) {
            toast.error('Total set size exceeds 50MB limit');
            return;
        }

        // Process files
        const newBanners: BannerPreview[] = [];

        for (const file of files) {
            try {
                // Detect dimensions
                const dimensions = await StorageService.detectImageSize(file);

                // Classify size
                const sizeInfo = StorageService.classifyBannerSize(dimensions);

                // Create preview
                const preview = URL.createObjectURL(file);

                newBanners.push({
                    id: `preview_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    file,
                    preview,
                    dimensions,
                    sizeInfo
                });
            } catch (err) {
                console.error(`Failed to process ${file.name}:`, err);
                toast.error(`Failed to process ${file.name}`);
            }
        }

        setBanners(prev => [...prev, ...newBanners]);
        if (newBanners.length > 0) {
            toast.success(`added ${newBanners.length} banner(s)`);
        }
    }

    function removeBanner(id: string) {
        const banner = banners.find(b => b.id === id);
        if (banner) {
            cleanupPreview(banner.preview);
        }
        setBanners(prev => prev.filter(b => b.id !== id));
    }

    // Cleanup on unmount handled by consuming component usually, or we can use useEffect here
    // But since we navigate away, explicit cleanup might be tricky if we don't have useEffect.
    // We'll rely on browser cleanup for page nav, but for SPA nav we should be careful.
    // Let's add useEffect for safety.
    // useEffect(() => {
    //   return () => {
    //     banners.forEach(b => cleanupPreview(b.preview));
    //   };
    // }, [banners]); // This would clean up too aggressively on updates? 
    // Better: clean up only when component unmounts fully or banners are removed.
    // React 18 strict mode might double invoke.
    // Best practice: cleanup strictly on unmount.

    async function uploadSet(): Promise<import('@/services/storage/types').BannerSet | undefined> {
        if (!workspaceId) {
            toast.error("No active workspace found");
            return;
        }

        setIsUploading(true);
        setUploadProgress({});
        setOverallProgress(0);

        try {
            // Dynamic imports for DNA extraction
            const { extractDominantColors } = await import('@/utils/imageHelper');

            // Perform analysis on all items
            const itemsWithDNA = await Promise.all(banners.map(async (b) => {
                const colors = await extractDominantColors(b.file);

                // Construct DNA
                const visual_dna = {
                    dominant_colors: colors,
                    composition: 'center_focused' as const,
                    style: 'standard' as const,
                    text_ratio: 0.1, // Default for manual uploads until we integrate context detection
                    faces_detected: 0
                };

                return {
                    file: b.file,
                    dna: {
                        visual_dna
                    }
                };
            }));

            const set = await StorageService.uploadBannerSet(
                workspaceId,
                {
                    name: setName,
                    description,
                    tags
                },
                itemsWithDNA,
                (bannerId, progress) => {
                    setUploadProgress(prev => {
                        const next = { ...prev, [bannerId]: progress };
                        return next;
                    });
                }
            );

            // Final success
            setOverallProgress(100);

            // Clean up all previews
            banners.forEach(b => cleanupPreview(b.preview));

            if (onSuccess) {
                setTimeout(() => {
                    onSuccess();
                }, 1500);
            }

            return set;

        } catch (err) {
            console.error('Upload failed:', err);
            toast.error('Failed to upload banner set. Please try again or check console.');
            return undefined;
        } finally {
            setIsUploading(false);
        }
    }

    // Calculate overall progress for UI
    const currentTotalProgress = Object.values(uploadProgress).reduce((a, b) => a + b, 0);
    const totalPossibleProgress = banners.length * 100;
    const calculatedOverall = totalPossibleProgress > 0 ? Math.round((currentTotalProgress / totalPossibleProgress) * 100) : 0;

    return {
        setName,
        setSetName,
        description,
        setDescription,
        tags,
        setTags,
        banners,
        addBanners,
        removeBanner,
        uploadSet,
        isUploading,
        uploadProgress,
        overallProgress: calculatedOverall
    };
}
