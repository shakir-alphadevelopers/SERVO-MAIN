import React from 'react';
import { BannerPreviewCard } from './BannerPreviewCard';
import { SizeClassification } from '@/services/storage/types';

interface BannerPreview {
    id: string;
    file: File;
    preview: string;
    dimensions: { width: number; height: number };
    sizeInfo: SizeClassification;
}

interface BannerPreviewGridProps {
    banners: BannerPreview[];
    onRemove: (id: string) => void;
    uploadProgress: Record<string, number>;
    disabled?: boolean;
}

export function BannerPreviewGrid({
    banners,
    onRemove,
    uploadProgress,
    disabled = false
}: BannerPreviewGridProps) {
    return (
        <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                Preview
                <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full text-[10px]">
                    {banners.length}
                </span>
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {banners.map((banner) => (
                    <BannerPreviewCard
                        key={banner.id}
                        banner={banner}
                        onRemove={() => onRemove(banner.id)}
                        progress={uploadProgress[banner.id]}
                        disabled={disabled}
                    />
                ))}
            </div>
        </div>
    );
}
