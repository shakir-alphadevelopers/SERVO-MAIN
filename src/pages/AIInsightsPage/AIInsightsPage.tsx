
import React, { useEffect, useState } from 'react';
import { AIInsights } from '@/types/insights';
import { analyzeWinningPatterns, getAIInsights, InsightsError } from '@/services/insights';
import { useUserProfile } from '@/hooks/useUserProfile';

import InsightsHeader from './components/InsightsHeader';
import SummaryCards from './components/SummaryCards/SummaryCards';
import ColorChart from './components/ColorChart/ColorChart';
import CompositionChart from './components/CompositionChart/CompositionChart';
import RecommendationsList from './components/RecommendationsList/RecommendationsList';
import EmptyState from './components/EmptyState';
import LoadingState from './components/LoadingState';
import { toast } from 'sonner';

export default function AIInsightsPage() {
    const { profile, loading: profileLoading } = useUserProfile();

    // Use profile UID as workspaceId. If not loaded yet, null.
    const workspaceId = profile?.uid || null;

    const [insights, setInsights] = useState<AIInsights | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<'all' | 'ab_only' | 'winners'>('all');

    // Load existing insights on mount
    useEffect(() => {
        if (workspaceId) {
            loadInsights();
        } else if (!profileLoading && !workspaceId) {
            setLoading(false); // Stop loading if no user found (auth wrapper should handle, but just in case)
        }
    }, [workspaceId, profileLoading]);

    async function loadInsights() {
        if (!workspaceId) return;

        try {
            setLoading(true);
            setError(null);
            // Attempt to load cached/stored insights first
            const data = await getAIInsights(workspaceId);
            setInsights(data);

            // If no data, we stay in "empty" state (insights is null)
        } catch (err: any) {
            console.error("Load failed", err);
        } finally {
            setLoading(false);
        }
    }

    async function handleRefresh() {
        if (!workspaceId) return;

        try {
            setRefreshing(true);
            setError(null);
            const data = await analyzeWinningPatterns(workspaceId, filter);
            setInsights(data);
            toast.success("Insights gained!");
        } catch (err: any) {
            if (err instanceof InsightsError) {
                if (err.code === 'INSUFFICIENT_DATA') {
                    setError('Not enough data. Run at least 5 tests to unlock insights.');
                    toast.error("Need more data (5+ tests) to analyze.");
                } else {
                    setError(err.message);
                    toast.error("Analysis failed: " + err.message);
                }
            } else {
                setError('Failed to analyze patterns. Please try again.');
                toast.error("Unexpected error during analysis.");
            }
        } finally {
            setRefreshing(false);
        }
    }

    function handleFilterChange(newFilter: typeof filter) {
        setFilter(newFilter);
        if (insights) {
            handleRefresh();
        }
    }

    if (loading || profileLoading) {
        return <LoadingState />;
    }

    // Scenario: No insights generated yet, OR error occurred clearing state
    if (!insights) {
        return (
            <EmptyState
                onGenerate={handleRefresh}
                isGenerating={refreshing}
                error={error}
            />
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 p-6 space-y-8">
            <InsightsHeader
                filter={filter}
                onFilterChange={handleFilterChange}
                onRefresh={handleRefresh}
                refreshing={refreshing}
                lastUpdated={insights.metadata.generatedAt as string}
                creativeCount={insights.summary.testedCreatives}
            />

            <SummaryCards summary={insights.summary} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ColorChart data={insights.colorPerformance} />
                <CompositionChart data={insights.compositionPerformance} />
            </div>

            <RecommendationsList recommendations={insights.recommendations} />
        </div>
    );
}
