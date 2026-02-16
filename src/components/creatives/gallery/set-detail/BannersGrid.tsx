import { useState } from 'react';
import { SizeBadge } from '@/components/creatives/upload/SizeBadge';
import { StatusBadge } from '@/components/creatives/dna/performance/StatusBadge';
import { Button, Badge } from '@/components/shared/ui/UIComponents';
import { Eye } from 'lucide-react';
import { DNAModal } from '@/components/creatives/dna/DNAModal';
import { CreativeDNA } from '@/services/storage/types';

interface BannersGridProps {
    banners: CreativeDNA[];
}

export function BannersGrid({ banners }: BannersGridProps) {
    const [selectedBannerId, setSelectedBannerId] = useState<string | null>(null);

    // Helper to fallback to URL if image_url missing
    const getImageUrl = (banner: CreativeDNA) => {
        // Prioritize image_url (Phase 9), then url (Classic), then fallback
        return banner.image_url || banner.url || '';
    };

    return (
        <>
            <div className="bg-white border rounded-lg p-6">
                <h2 className="text-xl font-bold mb-6">All Banners</h2>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {banners.map((banner) => (
                        <div
                            key={banner.id}
                            className="border rounded-lg overflow-hidden hover:shadow-lg transition-shadow group"
                        >
                            {/* Thumbnail */}
                            <div
                                className="aspect-video bg-gray-100 relative items-center flex justify-center p-2 cursor-pointer group-hover:opacity-95 transition-opacity"
                                onClick={() => {
                                    const url = getImageUrl(banner);
                                    if (url) window.open(url, '_blank');
                                }}
                            >
                                <img
                                    src={getImageUrl(banner)}
                                    alt={`${banner.dimensions.width}x${banner.dimensions.height}`}
                                    className="max-w-full max-h-full object-contain"
                                    onError={(e) => {
                                        // Fallback placeholder
                                        (e.target as HTMLImageElement).src = 'https://placehold.co/600x400?text=Image+Not+Found';
                                    }}
                                />

                                {/* Size Badge */}
                                <div className="absolute top-2 right-2">
                                    {banner.size_classification && (
                                        <SizeBadge
                                            sizeInfo={banner.size_classification}
                                            dimensions={banner.dimensions}
                                        />
                                    )}
                                </div>
                            </div>

                            {/* Mini Metrics */}
                            <div className="p-3 bg-white">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-gray-900">
                                        {((banner.performance?.ctr || 0) * 100).toFixed(2)}% CTR
                                    </span>
                                    {banner.performance?.status && (
                                        <StatusBadge status={banner.performance.status === 'draft' ? 'testing' : banner.performance.status} size="sm" />
                                    )}
                                </div>

                                <p className="text-xs text-gray-500 mb-3">
                                    {(banner.performance?.impressions || 0).toLocaleString()} impressions
                                </p>

                                <div className="flex gap-2 mt-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="flex-1"
                                        onClick={() => setSelectedBannerId(banner.id)}
                                    >
                                        <Eye className="w-4 h-4 mr-2" />
                                        DNA
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="px-2"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            // Handle async download in a detached promise
                                            (async () => {
                                                const url = getImageUrl(banner);
                                                if (!url) return;
                                                try {
                                                    const response = await fetch(url);
                                                    const blob = await response.blob();
                                                    const blobUrl = window.URL.createObjectURL(blob);
                                                    const a = document.createElement('a');
                                                    a.href = blobUrl;
                                                    const ext = banner.dimensions.format || 'jpg';
                                                    a.download = `banner_${banner.dimensions.width}x${banner.dimensions.height}.${ext}`;
                                                    document.body.appendChild(a);
                                                    a.click();
                                                    document.body.removeChild(a);
                                                    window.URL.revokeObjectURL(blobUrl);
                                                } catch (err) {
                                                    console.error(err);
                                                    window.open(url, '_blank');
                                                }
                                            })();
                                        }}
                                    >
                                        Download
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* DNA Modal */}
            {selectedBannerId && (
                <DNAModal
                    creativeId={selectedBannerId}
                    isOpen={!!selectedBannerId}
                    onClose={() => setSelectedBannerId(null)}
                />
            )}
        </>
    );
}
