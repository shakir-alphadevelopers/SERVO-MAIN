import React from 'react';
import { Layers, Calendar } from 'lucide-react';
import { BannerSet } from '@/services/storage/types';


interface SetCardProps {
    set: BannerSet;
    onClick?: () => void;
}

export function SetCard({ set, onClick }: SetCardProps) {
    // We don't have banner images in the Set object directly unless we fetch them or use an enriched type.
    // The 'BannerSet' type has 'banner_ids'. We might not have thumbnails immediately.
    // Ideally, 'BannerSet' should track a 'preview_url' or 'thumbnails' array for the cover.
    // For now, we'll show a placeholder or handle it if we have the 'BannerSetWithBanners' type or can fetch.
    // Actually, standard list functions just return 'BannerSet'.
    // We can't show images unless we have them. 
    // Design decision: Show a generic "Folder" with metadata, or async load one image?
    // Let's stick to a nice folder design for now.

    return (
        <div
            onClick={onClick}
            className="group relative bg-white border border-slate-200 rounded-2xl overflow-hidden hover:shadow-lg transition-all cursor-pointer hover:border-indigo-300"
        >
            <div className="aspect-[4/3] bg-slate-50 relative p-6 flex flex-col items-center justify-center border-b border-slate-100 group-hover:bg-indigo-50/30 transition-colors">
                {/* Folder Stack Effect */}
                <div className="absolute top-4 left-4 right-4 h-full bg-white border border-slate-200 rounded-xl shadow-sm z-0 translate-y-2 opacity-60 scale-95" />
                <div className="absolute top-2 left-2 right-2 h-full bg-white border border-slate-200 rounded-xl shadow-sm z-10 translate-y-1 opacity-80 scale-[0.98]" />

                <div className="relative z-20 bg-white w-20 h-20 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform duration-300">
                    <Layers className="w-8 h-8 text-indigo-500" />
                </div>

                <span className="relative z-20 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                    {set.banner_count} Banners
                </span>
            </div>

            <div className="p-4">
                <h3 className="font-bold text-slate-900 truncate" title={set.name}>
                    {set.name}
                </h3>

                {set.description && (
                    <p className="text-xs text-slate-500 truncate mt-1">
                        {set.description}
                    </p>
                )}

                <div className="flex items-center gap-2 mt-3 text-[10px] text-slate-400 font-medium">
                    <Calendar className="w-3 h-3" />
                    <span>
                        <span>
                            {new Date(set.created_at).toLocaleDateString()}
                        </span>
                    </span>
                </div>

                {set.tags && set.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3">
                        {set.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[9px] font-bold uppercase tracking-wide">
                                {tag}
                            </span>
                        ))}
                        {set.tags.length > 3 && (
                            <span className="px-1.5 py-0.5 bg-slate-50 text-slate-400 rounded text-[9px] font-bold">
                                +{set.tags.length - 3}
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
