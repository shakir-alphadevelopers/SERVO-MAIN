import { useState, useEffect } from 'react';
import { StorageService } from '@/services/storage';
import { useWorkspace } from '@/hooks/useWorkspace';
import { toast } from 'sonner';

type LogoType = 'primary' | 'secondary' | 'favicon';

export interface UseBrandLogosReturn {
    logos: {
        primary: string | null;
        secondary: string | null;
        favicon: string | null;
    };
    isLoading: boolean;
    uploadProgress: number;
    error: string | null;

    uploadLogo: (type: LogoType, file: File) => Promise<void>;
    deleteLogo: (type: LogoType) => Promise<void>;
    downloadLogo: (type: LogoType, url: string) => void;
    refreshLogos: () => Promise<void>;
}

export function useBrandLogos(): UseBrandLogosReturn {
    const { workspaceId } = useWorkspace();

    const [logos, setLogos] = useState<{
        primary: string | null;
        secondary: string | null;
        favicon: string | null;
    }>({
        primary: null,
        secondary: null,
        favicon: null
    });

    const [isLoading, setIsLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

    // Load existing logos on mount
    useEffect(() => {
        if (workspaceId) {
            loadLogos();
        }
    }, [workspaceId]);

    async function loadLogos() {
        if (!workspaceId) return;

        setIsLoading(true);
        setError(null);

        try {
            // Try to load each logo type
            const logoTypes: LogoType[] = ['primary', 'secondary', 'favicon'];
            const loadedLogos: Record<string, string | null> = {};

            await Promise.all(
                logoTypes.map(async (type) => {
                    try {
                        const ext = type === 'favicon' ? 'ico' : 'png'; // Assumption: uploads convert/enforce extensions or we check multiple. 
                        // NOTE: StorageService.uploadLogo enforces .png for logos and .ico for favicon in current impl.
                        // If we allow multiple extensions, we might need to check which one exists or listDir.
                        // For MVP based on current storageService, we stick to fixed extensions or lookups.
                        // StorageService.uploadLogo uses logic: "type === 'favicon' ? 'ico' : (file.name.split('.').pop() || 'png')"
                        // This means extension could be jpg/svg too. 
                        // Problem: We don't know the extension of the uploaded file if we just construct path.
                        // Solution: For MVP Phase 1, we should probably stick to a standard extension OR try to get metadata/url for common extensions.
                        // OR simpler: Try to get download URL for likely extensions. 

                        // Let's try the logical ones based on uploadLogo implementation. 
                        // Actually `uploadLogo` implementation I wrote keeps original extension...
                        // "const ext = type === 'favicon' ? 'ico' : (file.name.split('.').pop() || 'png');"
                        // This is problematic for retrieval without metadata.

                        // FIX: Let's assume user uploads PNG/JPG/SVG. We need to check existence. 
                        // BUT `StorageService.getFileUrl` takes a path.
                        // Only way to know for sure is to LIST the directory `brand/current/logos/` and match prefixes.
                        // `StorageService` doesn't have list method exposed nicely for this yet.
                        // 
                        // ALTERNATIVE: Start strict. Enforce PNG for logos, ICO for favicon? 
                        // Spec said "Supported formats: PNG, JPG, JPEG, SVG".
                        // So we need to handle variable extensions.
                        // 
                        // OPTION 2: Use `basePath/brand/current/logos/primary` (no ext) if Storage supported it (it doesn't).
                        // OPTION 3: Just try the allowed extensions.

                        const extensions = type === 'favicon' ? ['ico'] : ['png', 'jpg', 'jpeg', 'svg'];
                        let foundUrl: string | null = null;

                        for (const ext of extensions) {
                            try {
                                const path = `workspaces/${workspaceId}/brand/current/logos/${type}.${ext}`;
                                const url = await StorageService.getFileUrl(path);
                                if (url) {
                                    foundUrl = url;
                                    break;
                                }
                            } catch (e) {
                                // Ignore not found
                            }
                        }

                        loadedLogos[type] = foundUrl;
                    } catch (err) {
                        loadedLogos[type] = null;
                    }
                })
            );

            setLogos({
                primary: loadedLogos.primary || null,
                secondary: loadedLogos.secondary || null,
                favicon: loadedLogos.favicon || null
            });
        } catch (err) {
            console.error('Failed to load logos:', err);
            setError('Failed to load logos');
        } finally {
            setIsLoading(false);
        }
    }

    async function uploadLogo(type: LogoType, file: File) {
        if (!workspaceId) return;

        setIsLoading(true);
        setError(null);
        setUploadProgress(0);

        try {
            const validation = validateFile(file, type);
            if (!validation.valid) {
                throw new Error(validation.error);
            }

            // Simulate upload progress
            const progressInterval = setInterval(() => {
                setUploadProgress(prev => Math.min(prev + 10, 90));
            }, 100);

            const url = await StorageService.uploadLogo(workspaceId, file, type);

            clearInterval(progressInterval);
            setUploadProgress(100);

            setLogos(prev => ({ ...prev, [type]: url }));

            toast.success(`${capitalize(type)} logo uploaded successfully!`);

            setTimeout(() => setUploadProgress(0), 500);

        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Upload failed';
            setError(errorMessage);
            toast.error(`Failed to upload logo: ${errorMessage}`);
        } finally {
            setIsLoading(false);
        }
    }

    async function deleteLogo(type: LogoType) {
        if (!workspaceId) return;

        setIsLoading(true);
        setError(null);

        try {
            // We need to know the extension to delete.
            // Since we already have the URL in state, we might parse it, BUT URL from Firebase is complex.
            // Better to re-check extensions or store metadata.
            // Simple brute force delete for all allowed extensions for this type to ensure cleanup.
            const extensions = type === 'favicon' ? ['ico'] : ['png', 'jpg', 'jpeg', 'svg'];

            for (const ext of extensions) {
                const path = `workspaces/${workspaceId}/brand/current/logos/${type}.${ext}`;
                try {
                    await StorageService.deleteFile(path);
                } catch (e) {
                    // Ignore if file doesn't exist
                }
            }

            setLogos(prev => ({ ...prev, [type]: null }));
            toast.success(`${capitalize(type)} logo deleted`);
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Delete failed';
            setError(errorMessage);
            toast.error(`Failed to delete logo: ${errorMessage}`);
        } finally {
            setIsLoading(false);
        }
    }

    function downloadLogo(type: LogoType, url: string) {
        // Direct download might be blocked by CORS or browser behavior if just opening new tab.
        // Fetch blob and download is better UX.
        fetch(url)
            .then(response => response.blob())
            .then(blob => {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = `${type}-logo`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                toast.success('Logo downloaded');
            })
            .catch(err => {
                console.error("Download failed", err);
                toast.error("Failed to download logo");
                // Fallback to open in new tab
                window.open(url, '_blank');
            });
    }

    return {
        logos,
        isLoading,
        uploadProgress,
        error,
        uploadLogo,
        deleteLogo,
        downloadLogo,
        refreshLogos: loadLogos
    };
}

// Helper functions
function validateFile(file: File, type: LogoType): { valid: boolean; error?: string } {
    const MAX_SIZE = 5 * 1024 * 1024; // 5MB
    if (file.size > MAX_SIZE) {
        return { valid: false, error: 'File too large (max 5MB)' };
    }

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    // Favicon usually .ico, but modern browsers support png/svg favicons too.
    // The spec said: "Supported formats: PNG, JPG, JPEG, SVG".
    // If type is favicon, we might not strictly enforce .ico if spec allows others. 
    // Spec said: "Favicon specific: 16x16 to 512x512 recommended". It didn't explicitly restrict type to .ico only.
    // We'll allow standard images for all.

    if (!allowedTypes.includes(file.type) && !(type === 'favicon' && file.name.endsWith('.ico'))) {
        if (type === 'favicon' && file.type === 'image/x-icon') {
            // Allow ico
        } else {
            return { valid: false, error: 'Invalid file type. Use PNG, JPG, or SVG' };
        }
    }

    return { valid: true };
}

function capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
}
