import { useState } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { Button } from '@/components/shared/ui/UIComponents';
import { Download, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { BannerSetWithBanners } from '@/services/storage/types';

interface DownloadAllButtonProps {
    set: BannerSetWithBanners;
}

export function DownloadAllButton({ set }: DownloadAllButtonProps) {
    const { workspaceId } = useWorkspace();
    const [isDownloading, setIsDownloading] = useState(false);
    const [progress, setProgress] = useState(0);

    const handleDownload = async () => {
        setIsDownloading(true);
        setProgress(0);

        try {
            toast.info('Preparing zip file...');

            await StorageService.downloadBannerSet(
                workspaceId,
                set.id,
                set.name,
                (percent) => setProgress(percent)
            );

            toast.success(`Downloaded ${set.banner_count} banners! (Checked ${set.banners?.length || 0} items)`);
        } catch (err) {
            console.error('Download failed:', err);
            toast.error('Failed to download banner set');
        } finally {
            setIsDownloading(false);
            setProgress(0);
        }
    };

    return (
        <Button
            onClick={handleDownload}
            disabled={isDownloading}
            size="sm"
        >
            {isDownloading ? (
                <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {progress > 0 ? `Zipping ${progress}%` : 'Preparing...'}
                </>
            ) : (
                <>
                    <Download className="w-4 h-4 mr-2" />
                    Download All
                </>
            )}
        </Button>
    );
}
