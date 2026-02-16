// src/hooks/useAnalytics.ts
// Hook for tracking analytics events in Action Center

import { useCallback } from 'react';
import { analytics, ACTION_CENTER_EVENTS, ActionCenterEventName } from '@/utils/analytics';

interface ActionCenterEventProperties {
    ad_account_id?: string;
    action_count?: number;
    action_types?: string[];
    type?: string;
    severity_filter?: string;
    selected_count?: number;
    success?: boolean;
    error_message?: string;
    rating?: string;
    tooltip_id?: string;
    snapshot_id?: string;
    action_id?: string;
    success_count?: number;
    fail_count?: number;
}

export function useAnalytics(adAccountId?: string) {
    const track = useCallback((
        eventName: ActionCenterEventName,
        properties?: ActionCenterEventProperties
    ) => {
        analytics.track(eventName, {
            ...properties,
            ad_account_id: adAccountId,
            component: 'action_center'
        });
    }, [adAccountId]);

    // Convenience methods for common events
    const trackActionExpanded = useCallback((actionId: string) => {
        track(ACTION_CENTER_EVENTS.ACTION_EXPANDED, { action_id: actionId } as any);
    }, [track]);

    const trackActionSelected = useCallback((selectedCount: number) => {
        track(ACTION_CENTER_EVENTS.ACTION_SELECTED, { selected_count: selectedCount });
    }, [track]);

    const trackApplyStarted = useCallback((actionCount: number, actionTypes: string[]) => {
        track(ACTION_CENTER_EVENTS.BATCH_APPLY_STARTED, {
            action_count: actionCount,
            action_types: actionTypes
        });
    }, [track]);

    const trackApplySuccess = useCallback((actionCount: number, snapshotId: string) => {
        track(ACTION_CENTER_EVENTS.BATCH_APPLY_SUCCESS, {
            action_count: actionCount,
            snapshot_id: snapshotId,
            success: true
        });
    }, [track]);

    const trackApplyFailure = useCallback((errorMessage: string) => {
        track(ACTION_CENTER_EVENTS.BATCH_APPLY_FAILURE, {
            error_message: errorMessage,
            success: false
        });
    }, [track]);

    const trackFeedback = useCallback((rating: 'negative' | 'neutral' | 'positive', snapshotId: string) => {
        track(ACTION_CENTER_EVENTS.FEEDBACK_SUBMITTED, {
            rating,
            snapshot_id: snapshotId
        });
    }, [track]);

    const trackOnboardingComplete = useCallback(() => {
        track(ACTION_CENTER_EVENTS.ONBOARDING_COMPLETED);
    }, [track]);

    const trackTooltipViewed = useCallback((tooltipId: string) => {
        track(ACTION_CENTER_EVENTS.TOOLTIP_VIEWED, { tooltip_id: tooltipId });
    }, [track]);

    return {
        track,
        trackActionExpanded,
        trackActionSelected,
        trackApplyStarted,
        trackApplySuccess,
        trackApplyFailure,
        trackFeedback,
        trackOnboardingComplete,
        trackTooltipViewed,
        events: ACTION_CENTER_EVENTS
    };
}

export default useAnalytics;
