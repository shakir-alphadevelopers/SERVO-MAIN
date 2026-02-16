import { useState, useCallback } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { BannerSetWithBanners, CreativeDNA } from '@/services/storage/types';

export interface AggregatePerformance {
    totalImpressions: number;
    totalClicks: number;
    totalConversions: number;
    avgCTR: number;
    avgConversionRate: number;
    overallStatus: 'winning' | 'testing' | 'losing' | 'no_data';
    bestPerformer?: {
        banner: CreativeDNA;
        ctr: number;
    };
    worstPerformer?: {
        banner: CreativeDNA;
        ctr: number;
    };
    rankedBanners: Array<{
        banner: CreativeDNA;
        ctr: number;
        rank: number;
    }>;
}

export function useSetPerformance() {
    const { workspaceId } = useWorkspace();

    const [set, setSet] = useState<BannerSetWithBanners | null>(null);
    const [aggregatePerformance, setAggregatePerformance] = useState<AggregatePerformance | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadSet = useCallback(async (setId: string) => {
        setIsLoading(true);
        setError(null);

        try {
            if (!workspaceId) {
                // If ID is missing (e.g. auth loading), silently wait or return.
                // Depending on concurrency, we might want to set error or just wait.
                // Ideally, useWorkspace loading state should govern this.
                return;
            }

            // Load set with all banners
            const loadedSet = await StorageService.getCreativeSet(workspaceId, setId);
            setSet(loadedSet);

            // Calculate aggregate performance
            const performance = aggregateSetPerformance(loadedSet.banners || []);
            setAggregatePerformance(performance);
        } catch (err) {
            console.error('Failed to load set:', err);
            setError(err instanceof Error ? err.message : 'Failed to load set');
        } finally {
            setIsLoading(false);
        }
    }, [workspaceId]);

    return {
        set,
        aggregatePerformance,
        isLoading,
        error,
        loadSet
    };
}

// Performance aggregation function
function aggregateSetPerformance(banners: CreativeDNA[]): AggregatePerformance {
    // Filter banners with performance data
    const bannersWithData = banners.filter(b =>
        b.performance && b.performance.impressions > 0
    );

    // If no data, return no_data status
    if (bannersWithData.length === 0) {
        return {
            totalImpressions: 0,
            totalClicks: 0,
            totalConversions: 0,
            avgCTR: 0,
            avgConversionRate: 0,
            overallStatus: 'no_data',
            rankedBanners: []
        };
    }

    // Calculate totals
    const totalImpressions = bannersWithData.reduce((sum, b) =>
        sum + (b.performance?.impressions || 0), 0
    );

    const totalClicks = bannersWithData.reduce((sum, b) =>
        sum + (b.performance?.clicks || 0), 0
    );

    const totalConversions = bannersWithData.reduce((sum, b) =>
        sum + (b.performance?.conversions || 0), 0
    );

    // Calculate averages
    const avgCTR = totalImpressions > 0
        ? totalClicks / totalImpressions
        : 0;

    const avgConversionRate = totalClicks > 0
        ? totalConversions / totalClicks
        : 0;

    // Determine overall status
    let overallStatus: 'winning' | 'testing' | 'losing';
    if (avgCTR > 0.03 && totalConversions > 10) {
        overallStatus = 'winning';
    } else if (avgCTR >= 0.01 || totalConversions >= 5) {
        overallStatus = 'testing';
    } else {
        overallStatus = 'losing';
    }

    // Rank by CTR (descending)
    const rankedBanners = bannersWithData
        .map((banner, index) => ({
            banner,
            ctr: banner.performance?.ctr || 0,
            rank: index + 1
        }))
        .sort((a, b) => b.ctr - a.ctr)
        .map((item, index) => ({ ...item, rank: index + 1 }));

    // Best and worst performers
    const bestPerformer = rankedBanners[0];
    const worstPerformer = rankedBanners[rankedBanners.length - 1];

    return {
        totalImpressions,
        totalClicks,
        totalConversions,
        avgCTR,
        avgConversionRate,
        overallStatus,
        bestPerformer,
        worstPerformer,
        rankedBanners
    };
}
