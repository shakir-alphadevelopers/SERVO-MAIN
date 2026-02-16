// src/hooks/useAILearning.ts
// Hook for AI Learning state and actions

import { useState, useEffect, useCallback } from 'react';
import {
    AILearningState,
    AIMemorySummary,
    LearningEvent
} from '@/types/ai';
import {
    getMemorySummary,
    submitCorrection
} from '@/services/api/aiMemoryService';

const INITIAL_STATE: AILearningState = {
    isLearning: false,
    lastLearningEvent: null,
    memorySummary: null,
    performanceHealth: 100,
};

export function useAILearning() {
    const [state, setState] = useState<AILearningState>(INITIAL_STATE);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetch memory summary on mount
    const fetchMemorySummary = useCallback(async () => {
        try {
            setLoading(true);
            const summary = await getMemorySummary();
            setState(prev => ({ ...prev, memorySummary: summary }));
        } catch (e: any) {
            // Don't fail - learning is enhancement, not critical
            console.warn('Failed to fetch memory summary:', e.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMemorySummary();
    }, [fetchMemorySummary]);

    // Submit a correction to help AI learn
    const submitUserCorrection = useCallback(async (params: {
        originalOutput: string;
        correction: string;
        context: string;
        workspaceId: string;
    }) => {
        try {
            setState(prev => ({ ...prev, isLearning: true }));

            const result = await submitCorrection(params);

            const event: LearningEvent = {
                type: 'correction',
                category: 'correction',
                success: result.success,
                timestamp: new Date(),
            };

            setState(prev => ({
                ...prev,
                isLearning: false,
                lastLearningEvent: event,
            }));

            // Refresh summary
            await fetchMemorySummary();

            return result;
        } catch (e: any) {
            setError(e.message);
            setState(prev => ({ ...prev, isLearning: false }));
            throw e;
        }
    }, [fetchMemorySummary]);

    // Simulate learning event (for external triggers)
    const triggerLearningEvent = useCallback((event: LearningEvent) => {
        setState(prev => ({
            ...prev,
            lastLearningEvent: event,
        }));
    }, []);

    return {
        ...state,
        loading,
        error,
        submitUserCorrection,
        triggerLearningEvent,
        refreshMemorySummary: fetchMemorySummary,
    };
}

export default useAILearning;
