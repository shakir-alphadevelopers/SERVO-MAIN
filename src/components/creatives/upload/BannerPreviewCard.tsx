import React from 'react';
import { X, Check } from 'lucide-react';
import { SizeBadge } from './SizeBadge';
import { SizeClassification } from '@/services/storage/types';

interface BannerPreview {
    id: string;
    file: File;
    preview: string;
    dimensions: { width: number; height: number };
    sizeInfo: SizeClassification;
}

interface BannerPreviewCardProps {
    banner: BannerPreview;
    onRemove: () => void;
    progress?: number;
    disabled?: boolean;
}

export function BannerPreviewCard({
    banner,
    onRemove,
    progress,
    disabled = false
}: BannerPreviewCardProps) {
    const isUploading = progress !== undefined && progress < 100;
    const isComplete = progress === 100;

    return (
        <div className={`
      relative bg-white border-2 rounded-xl overflow-hidden group hover:shadow-lg transition-all
      ${isComplete ? 'border-green-500 ring-4 ring-green-100' : 'border-slate-200'}
      ${disabled ? 'opacity-70 pointer-events-none' : 'hover:border-indigo-300'}
    `}>
            {/* Thumbnail Area */}
            <div className="aspect-video bg-slate-100 relative overflow-hidden">
                <img
                    src={banner.preview}
                    alt={banner.file.name}
                    className="w-full h-full object-contain p-2"
                />

                {/* Size Badge */}
                <div className="absolute top-2 right-2">
                    <SizeBadge sizeInfo={banner.sizeInfo} dimensions={banner.dimensions} />
                </div>

                {/* Remove Button */}
                {!disabled && !isUploading && !isComplete && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemove();
                        }}
                        className="absolute top-2 left-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 translate-x-[-10px] group-hover:translate-x-0 group-hover:opacity-100 transition-all shadow-md hover:bg-red-600 hover:scale-110"
                        title="Remove banner"
                    >
                        <X className="w-3 h-3" />
                    </button>
                )}

                {/* Upload Overlay */}
                {isUploading && progress !== undefined && (
                    <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center backdrop-blur-sm">
                        <div className="text-center text-white w-full px-4">
                            <div className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden mb-2">
                                <div
                                    className="h-full bg-white transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <p className="text-[10px] font-bold uppercase tracking-widest">{Math.round(progress)}%</p>
                        </div>
                    </div>
                )}

                {/* Success Overlay */}
                {isComplete && (
                    <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center animate-in fade-in zoom-in duration-300">
                        <div className="bg-white p-2 rounded-full shadow-xl">
                            <Check className="w-6 h-6 text-green-500" />
                        </div>
                    </div>
                )}
            </div>

            {/* Info Footer */}
            <div className="p-3 border-t border-slate-100">
                <p className="text-xs font-bold truncate text-slate-700 mb-0.5" title={banner.file.name}>
                    {banner.file.name}
                </p>
                <p className="text-[10px] text-slate-400 font-medium">
                    {(banner.file.size / 1024 / 1024).toFixed(2)} MB
                </p>
            </div>
        </div>
    );
}
