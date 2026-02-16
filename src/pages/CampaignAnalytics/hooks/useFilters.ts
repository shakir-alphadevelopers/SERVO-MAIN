import { useState, useMemo } from 'react';
import type { CampaignSummary, AdPlatform } from '@/services/storage/types';

export function useFilters(campaigns: CampaignSummary[]) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPlatform, setSelectedPlatform] = useState<AdPlatform | null>(null);
    const [selectedStatus, setSelectedStatus] = useState<'active' | 'paused' | 'ended' | null>(null);

    const filteredCampaigns = useMemo(() => {
        return campaigns.filter(campaign => {
            // Search filter
            if (searchQuery) {
                const query = searchQuery.toLowerCase();
                const matchesSearch =
                    campaign.name.toLowerCase().includes(query) ||
                    campaign.objective.toLowerCase().includes(query);

                if (!matchesSearch) return false;
            }

            // Platform filter
            if (selectedPlatform && campaign.platform !== selectedPlatform) {
                return false;
            }

            // Status filter
            if (selectedStatus && campaign.status !== selectedStatus) {
                return false;
            }

            return true;
        });
    }, [campaigns, searchQuery, selectedPlatform, selectedStatus]);

    return {
        searchQuery,
        setSearchQuery,
        selectedPlatform,
        setSelectedPlatform,
        selectedStatus,
        setSelectedStatus,
        filteredCampaigns
    };
}
