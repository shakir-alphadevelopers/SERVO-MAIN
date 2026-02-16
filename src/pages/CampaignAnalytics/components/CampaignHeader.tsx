import React from 'react';
import { ArrowLeft, Calendar, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PlatformBadge from '@/components/ui/PlatformBadge';
import StatusBadge from '@/components/ui/StatusBadge';
import type { CampaignConfig, PlatformMetadata } from '@/services/storage/types';

interface CampaignHeaderProps {
    config: CampaignConfig;
    metadata: PlatformMetadata;
    onBack: () => void;
}

export default function CampaignHeader({ config, metadata, onBack }: CampaignHeaderProps) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
                <Button variant="ghost" size="icon" onClick={onBack} className="mt-1">
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl font-bold text-gray-900">{config.name}</h1>
                        <PlatformBadge platform={metadata.platform} />
                        <StatusBadge status={config.status} />
                    </div>
                    <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                        <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {new Date(config.date_range.start).toLocaleDateString()} - {new Date(config.date_range.end).toLocaleDateString()}
                        </div>
                        <div>•</div>
                        <div>Objective: {config.objective}</div>
                        <div>•</div>
                        <div>Budget: {config.budget.currency} {config.budget.total.toLocaleString()}</div>
                    </div>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
                <Button variant="outline" className="gap-2">
                    View on {metadata.platform === 'meta' ? 'Facebook' : metadata.platform === 'google' ? 'Google' : 'Platform'} <ExternalLink className="w-4 h-4" />
                </Button>
            </div>
        </div>
    );
}
