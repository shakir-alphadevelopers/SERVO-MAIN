import { useState, useEffect } from 'react';
import { StorageService } from '@/services/storage/storageService';
import type { CampaignConfig, PlatformMetadata, PlatformTargeting, CreativeMetadata, PlatformTextVariants, CampaignPerformanceData, CampaignInsights } from '@/services/storage/types';

interface CampaignDetail {
    config: CampaignConfig;
    metadata: PlatformMetadata;
    targeting: PlatformTargeting;
    creatives: CreativeMetadata[];
    text_variants: PlatformTextVariants;
    performance: CampaignPerformanceData;
    insights: CampaignInsights | null;
}

export function useCampaignDetail(workspaceId: string, campaignId: string) {
    const [detail, setDetail] = useState<CampaignDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadDetail = async () => {
        try {
            setLoading(true);
            setError(null);

            const data = await StorageService.loadCampaignDetail(workspaceId, campaignId);

            if (!data) {
                throw new Error('Campaign not found');
            }

            setDetail(data);
        } catch (err: any) {
            console.error('Failed to load campaign detail:', err);
            setError(err.message || 'Failed to load campaign');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDetail();
    }, [workspaceId, campaignId]);

    return {
        detail,
        loading,
        error,
        refresh: loadDetail
    };
}
