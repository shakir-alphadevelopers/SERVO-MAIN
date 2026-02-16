import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Image, Video } from 'lucide-react';
import type { CreativeMetadata, PerformanceMetrics } from '@/services/storage/types';

interface CreativesTabProps {
    creatives: CreativeMetadata[];
    performance?: Record<string, PerformanceMetrics>;
}

export default function CreativesTab({ creatives, performance }: CreativesTabProps) {
    if (!creatives || creatives.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500 bg-white rounded-lg border border-dashed">
                No creative assets found for this campaign.
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {creatives.map((creative) => {
                const metrics = performance?.[creative.id];

                return (
                    <Card key={creative.id} className="overflow-hidden group">
                        <div className="aspect-video bg-slate-100 relative">
                            {/* Placeholder for actual image/video since we map from imports */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                {creative.type === 'video' ? <Video className="w-8 h-8 text-gray-400" /> : <Image className="w-8 h-8 text-gray-400" />}
                            </div>
                            {/* If we had a URL (download_url is in type but might be empty in test), we'd show it */}
                            {creative.download_url && (
                                <img src={creative.download_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                            )}
                        </div>

                        <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-2">
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800 uppercase">
                                    {creative.type}
                                </span>
                                {metrics?.roas && (
                                    <span className={`text-xs font-bold ${metrics.roas >= 2 ? 'text-green-600' : 'text-gray-600'}`}>
                                        {metrics.roas.toFixed(1)}x ROAS
                                    </span>
                                )}
                            </div>

                            <div className="text-xs text-gray-500 space-y-1">
                                <div>{creative.dimensions?.width}x{creative.dimensions?.height}</div>
                                {metrics && (
                                    <div className="flex gap-3 pt-1 border-t mt-2">
                                        <div>
                                            <span className="block font-semibold text-gray-900">{metrics.clicks || 0}</span>
                                            <span className="block text-[10px]">Clicks</span>
                                        </div>
                                        <div>
                                            <span className="block font-semibold text-gray-900">{metrics.ctr?.toFixed(1) || 0}%</span>
                                            <span className="block text-[10px]">CTR</span>
                                        </div>
                                        <div>
                                            <span className="block font-semibold text-gray-900">{metrics.conversions || 0}</span>
                                            <span className="block text-[10px]">Conv</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}
