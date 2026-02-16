import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import type { PlatformTextVariants, AdPlatform, PerformanceMetrics } from '@/services/storage/types';

interface TextVariantsTabProps {
    textVariants: PlatformTextVariants;
    platform: AdPlatform;
    performance?: Record<string, PerformanceMetrics>;
}

export default function TextVariantsTab({ textVariants, platform, performance }: TextVariantsTabProps) {
    // Helper to render text list depending on platform structure
    const renderTextSection = (title: string, items?: string[]) => {
        if (!items || items.length === 0) return null;

        return (
            <div className="mb-6 last:mb-0">
                <h4 className="text-sm font-semibold text-gray-900 mb-3">{title}</h4>
                <div className="space-y-3">
                    {items.map((text, idx) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between gap-4">
                            <p className="text-sm text-gray-700">{text}</p>
                            {/* Placeholder for specific text performance if available */}
                            <div className="text-xs text-gray-400 whitespace-nowrap">
                                {/* Mock metric */}
                                Analysis pending
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Ad Copy Performance</CardTitle>
            </CardHeader>
            <CardContent>
                {platform === 'meta' && textVariants.meta && (
                    <>
                        {renderTextSection('Primary Texts', textVariants.meta.primary_texts)}
                        {renderTextSection('Headlines', textVariants.meta.headlines)}
                        {renderTextSection('Descriptions', textVariants.meta.descriptions)}
                    </>
                )}
                {/* Add minimal support for others */}
                {platform === 'google' && textVariants.google && (
                    <>
                        {renderTextSection('Headlines', textVariants.google.headlines)}
                        {renderTextSection('Descriptions', textVariants.google.descriptions)}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
