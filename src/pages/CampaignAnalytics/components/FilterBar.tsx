import React from 'react';
import { Button } from '@/components/ui/button';
import { Filter } from 'lucide-react';
import type { AdPlatform } from '@/services/storage/types';

interface FilterBarProps {
    selectedPlatform: AdPlatform | null;
    onPlatformChange: (platform: AdPlatform | null) => void;
    selectedStatus: 'active' | 'paused' | 'ended' | null;
    onStatusChange: (status: 'active' | 'paused' | 'ended' | null) => void;
}

export default function FilterBar({
    selectedPlatform,
    onPlatformChange,
    selectedStatus,
    onStatusChange
}: FilterBarProps) {
    return (
        <div className="flex gap-2 items-center flex-wrap">
            <div className="flex items-center gap-1 text-sm text-gray-500 mr-2">
                <Filter className="w-4 h-4" /> Filters:
            </div>

            {/* Platform Filter */}
            <select
                value={selectedPlatform || ''}
                onChange={(e) => onPlatformChange(e.target.value ? e.target.value as AdPlatform : null)}
                className="h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-950"
            >
                <option value="">All Platforms</option>
                <option value="meta">Meta Ads</option>
                <option value="google">Google Ads</option>
                <option value="tiktok">TikTok Ads</option>
                <option value="linkedin">LinkedIn Ads</option>
            </select>

            {/* Status Filter */}
            <select
                value={selectedStatus || ''}
                onChange={(e) => onStatusChange(e.target.value ? e.target.value as any : null)}
                className="h-10 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-950"
            >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="ended">Ended</option>
            </select>

            {(selectedPlatform || selectedStatus) && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        onPlatformChange(null);
                        onStatusChange(null);
                    }}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                    Clear
                </Button>
            )}
        </div>
    );
}
