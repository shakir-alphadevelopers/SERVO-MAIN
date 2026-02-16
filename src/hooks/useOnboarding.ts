// src/hooks/useOnboarding.ts
// Track onboarding state: welcome modal, tooltips, first action

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'adpilot_action_center_onboarding';

interface OnboardingState {
    hasSeenWelcome: boolean;
    seenTooltips: string[];
    hasCompletedFirstAction: boolean;
}

const DEFAULT_STATE: OnboardingState = {
    hasSeenWelcome: false,
    seenTooltips: [],
    hasCompletedFirstAction: false
};

export function useOnboarding() {
    const [state, setState] = useState<OnboardingState>(() => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                return JSON.parse(stored) as OnboardingState;
            }
        } catch (e) {
            console.warn('Failed to load onboarding state:', e);
        }
        return DEFAULT_STATE;
    });

    // Persist to localStorage
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            console.warn('Failed to save onboarding state:', e);
        }
    }, [state]);

    // Mark welcome modal as seen
    const markWelcomeSeen = useCallback(() => {
        setState(prev => ({ ...prev, hasSeenWelcome: true }));
    }, []);

    // Mark specific tooltip as seen
    const markTooltipSeen = useCallback((tooltipId: string) => {
        setState(prev => ({
            ...prev,
            seenTooltips: prev.seenTooltips.includes(tooltipId)
                ? prev.seenTooltips
                : [...prev.seenTooltips, tooltipId]
        }));
    }, []);

    // Check if tooltip was seen
    const hasSeenTooltip = useCallback((tooltipId: string) => {
        return state.seenTooltips.includes(tooltipId);
    }, [state.seenTooltips]);

    // Mark first action as completed (for celebration)
    const markFirstActionComplete = useCallback(() => {
        setState(prev => ({ ...prev, hasCompletedFirstAction: true }));
    }, []);

    // Reset onboarding (for testing)
    const resetOnboarding = useCallback(() => {
        setState(DEFAULT_STATE);
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    return {
        showWelcomeModal: !state.hasSeenWelcome,
        hasCompletedFirstAction: state.hasCompletedFirstAction,
        markWelcomeSeen,
        markTooltipSeen,
        hasSeenTooltip,
        markFirstActionComplete,
        resetOnboarding
    };
}

export default useOnboarding;
