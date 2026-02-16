import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import type { CampaignPerformanceData, CampaignConfig } from '@/services/storage/types';

interface OverviewTabProps {
    performance: CampaignPerformanceData;
    config: CampaignConfig;
}

export default function OverviewTab({ performance, config }: OverviewTabProps) {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Performance Over Time Chart Placeholder */}
                <Card className="col-span-full">
                    <CardHeader>
                        <CardTitle>Performance Over Time</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="h-64 bg-slate-50 flex items-center justify-center border border-dashed rounded-lg">
                            <span className="text-gray-400">Chart Component Placeholder (ROAS & Spend)</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Audience / Targeting Info (Stub) */}
                <Card>
                    <CardHeader>
                        <CardTitle>Targeting Overview</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2 text-sm text-gray-600">
                            <p>Breakdown by Age, Gender, and Location coming soon.</p>
                        </div>
                    </CardContent>
                </Card>

                {/* Platform Specific Metrics */}
                <Card>
                    <CardHeader>
                        <CardTitle>Platform Metrics</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center border-b pb-2">
                                <span className="text-gray-600">Impressions</span>
                                <span className="font-semibold">{performance.overall.impressions?.toLocaleString() || '-'}</span>
                            </div>
                            <div className="flex justify-between items-center border-b pb-2">
                                <span className="text-gray-600">Clicks</span>
                                <span className="font-semibold">{performance.overall.clicks?.toLocaleString() || '-'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-600">CPC</span>
                                <span className="font-semibold">${performance.overall.cpc?.toFixed(2) || '-'}</span>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
