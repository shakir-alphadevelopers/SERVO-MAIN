import React from 'react';
import { Calendar } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import PlatformBadge from '@/components/ui/PlatformBadge';
import StatusBadge from '@/components/ui/StatusBadge';
import type { CampaignSummary } from '@/services/storage/types';

interface CampaignCardProps {
    campaign: CampaignSummary;
    onClick: () => void;
}

export default function CampaignCard({ campaign, onClick }: CampaignCardProps) {
    const roasColor = campaign.performance.roas >= 3
        ? 'text-green-600'
        : campaign.performance.roas >= 2
            ? 'text-yellow-600'
            : 'text-red-600';

    return (
        <Card
            className="cursor-pointer hover:shadow-lg transition-shadow"
            onClick={onClick}
        >
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg truncate pr-2">
                            {campaign.name}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                            {campaign.objective}
                        </p>
                    </div>
                    <PlatformBadge platform={campaign.platform} />
                </div>

                <div className="flex items-center gap-2 mt-2">
                    <StatusBadge status={campaign.status} />
                    {campaign.automation_level && campaign.automation_level !== 'manual' && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                            {campaign.automation_level === 'advantage_plus' && 'Advantage+'}
                            {campaign.automation_level === 'smart_plus' && 'Smart+'}
                            {campaign.automation_level === 'pmax' && 'Performance Max'}
                            {campaign.automation_level === 'ai_max' && 'AI Max'}
                        </span>
                    )}
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {/* Performance Metrics */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <div className="text-sm text-gray-600">ROAS</div>
                        <div className={`text-2xl font-bold ${roasColor}`}>
                            {campaign.performance.roas.toFixed(2)}x
                        </div>
                    </div>

                    <div>
                        <div className="text-sm text-gray-600">Spend</div>
                        <div className="text-2xl font-bold">
                            ${campaign.performance.spend.toLocaleString()}
                        </div>
                    </div>

                    <div>
                        <div className="text-sm text-gray-600">Conversions</div>
                        <div className="text-xl font-semibold">
                            {campaign.performance.conversions}
                        </div>
                    </div>

                    <div>
                        <div className="text-sm text-gray-600">CTR</div>
                        <div className="text-xl font-semibold">
                            {campaign.performance.ctr.toFixed(2)}%
                        </div>
                    </div>
                </div>

                {/* Date Range */}
                <div className="flex items-center gap-2 text-sm text-gray-600 pt-2 border-t mt-4">
                    <Calendar className="w-4 h-4" />
                    <span>
                        {new Date(campaign.date_range.start).toLocaleDateString()} - {' '}
                        {new Date(campaign.date_range.end).toLocaleDateString()}
                    </span>
                </div>
            </CardContent>
        </Card>
    );
}
