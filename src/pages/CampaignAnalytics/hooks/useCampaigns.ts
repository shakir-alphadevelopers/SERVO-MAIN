import { useState, useEffect } from 'react';
import { StorageService } from '@/services/storage/storageService';
import type { CampaignSummary } from '@/services/storage/types';

export function useCampaigns(workspaceId: string) {
    const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadCampaigns = async () => {
        try {
            setLoading(true);
            setError(null);

            const data = await StorageService.loadCampaignList(workspaceId);
            setCampaigns(data);
        } catch (err: any) {
            console.error('Failed to load campaigns:', err);
            setError(err.message || 'Failed to load campaigns');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCampaigns();
    }, [workspaceId]);

    return {
        campaigns,
        loading,
        error,
        refresh: loadCampaigns
    };
}
