
import { functions } from './firebase';
import { httpsCallable } from 'firebase/functions';
import { analytics } from '@/utils/analytics';
import { ActionExperiment } from '@/types';

export type MemoryScope = 'user' | 'workspace' | 'global';

export interface UserMemory {
    id: string;
    scope: MemoryScope;
    actionType: string;
    pattern: {
        summary: string;
        rule: string;
        triggers: string[];
        examples: string[];
    };
    context?: {
        analysisType?: string;
        fileName?: string;
        keyMetrics?: Record<string, any>;
    };
    usageCount: number;
    successRate: number | null;
    weight: number;
    createdAt: string;
    updatedAt: string;
}


export interface CorrectionPayload {
    originalOutput: string;
    correction: string;
    context: string;
    actionType: string;
}

interface FeedbackResult {
    success: boolean;
    memoryId?: string;
    message?: string;
}

export interface GlobalInsight {
    id: string;
    summary: string;
    details: string[];
    evidenceCount: number;
    confidence: number;
    actionType: string;
}



// ActionExperiment imported from @/types

/**
 * Submit a correction to the AI
 */
export const submitCorrection = async (
    payload: CorrectionPayload & { scope?: MemoryScope; workspaceId?: string }
): Promise<FeedbackResult> => {
    const { originalOutput, correction, context, actionType = 'general', scope = 'user', workspaceId } = payload;
    try {
        const submitFn = httpsCallable(functions, 'submitCorrection');
        const result = await submitFn({
            originalOutput,
            correction,
            context,
            actionType,
            scope,
            workspaceId
        });

        const data = result.data as any;

        // Track analytics
        analytics.track('ai_correction_submitted', {
            actionType,
            scope,
            hasContext: !!context
        });

        return {
            success: true,
            memoryId: data.memoryId,
            message: data.message
        };
    } catch (error) {
        console.error("Failed to submit correction:", error);
        return { success: false, message: "Failed to save feedback" };
    }
}

/**
 * Submit positive feedback (wrapper for correction)
 */
export async function submitPositiveFeedback(
    payload: Omit<CorrectionPayload, 'correction'> & { scope?: MemoryScope; workspaceId?: string }
): Promise<FeedbackResult> {
    return submitCorrection({
        ...payload,
        correction: '[POSITIVE] User approved this output'
    });
}

/**
 * Save consolidated analysis results as a memory
 * Only called after explicit user approval
 */
export const saveAnalysisMemory = async (params: {
    workspaceId?: string;
    scope?: MemoryScope;
    analysisType: string;
    fileName?: string;
    consolidatedInsights: {
        summary: string;
        recommendation: string;
        keyPoints: string[];
        whatWorks?: string[];
    };
    keyMetrics?: Record<string, any>;
    score?: number;
}): Promise<FeedbackResult> => {
    try {
        const saveFn = httpsCallable(functions, 'saveAnalysisMemory');
        const result = await saveFn({
            ...params,
            scope: params.scope || 'user'
        });

        const data = result.data as any;

        analytics.track('ai_memory_saved', {
            type: params.analysisType,
            scope: params.scope || 'user'
        });

        return {
            success: true,
            memoryId: data.memoryId,
            message: "Analysis saved to AI memory"
        };
    } catch (error) {
        console.error("Failed to save analysis memory:", error);
        return { success: false, message: "Failed to save analysis" };
    }
};

/**
 * Get context for generation (calls backend)
 */
export const getGenerationContext = async (params: {
    workspaceId?: string;
    query: string;
    actionType?: string;
    language?: string;
}) => {
    try {
        const getContextFn = httpsCallable(functions, 'getGenerationContext');
        const result = await getContextFn(params);
        return result.data;
    } catch (error) {
        console.warn("Failed to get AI context:", error);
        return { contextString: '', memoriesUsed: [] };
    }
};

// Deprecated or Legacy functions (keep for compatibility if needed, or remove)

/**
 * Get user memories
 */
export const getUserMemories = async (params: {
    actionType?: string;
    workspaceId?: string;
    limit?: number;
}) => {
    try {
        const fn = httpsCallable(functions, 'getUserMemories');
        const result = await fn(params);
        return result.data as { memories: UserMemory[] };
    } catch (error) {
        console.error("Failed to get user memories:", error);
        return { memories: [] };
    }
};

/**
 * Delete user memory
 */
export const deleteUserMemory = async (memoryId: string) => {
    try {
        const fn = httpsCallable(functions, 'deleteUserMemory');
        await fn({ memoryId });
        return true;
    } catch (error) {
        console.error("Failed to delete memory:", error);
        throw error;
    }
};

/**
 * Get global insights
 */
export const getGlobalInsights = async (actionType?: string) => {
    try {
        const fn = httpsCallable(functions, 'getGlobalInsights');
        const result = await fn({ actionType });
        return result.data as { insights: GlobalInsight[] };
    } catch (error) {
        console.error("Failed to get global insights:", error);
        return { insights: [] };
    }
};

/**
 * Get workspace patterns
 */
export const getWorkspacePatterns = async (params: {
    workspaceId: string;
    patternType?: string;
}) => {
    try {
        const fn = httpsCallable(functions, 'getWorkspacePatterns');
        const result = await fn(params);
        return result.data as { patterns: any[] };
    } catch (error) {
        console.error("Failed to get workspace patterns:", error);
        return { patterns: [] };
    }
};

/**
 * Start an experiment
 */
export const startExperiment = async (params: {
    actionType: string;
    action: any;
    metricsBefore: any;
    workspaceId?: string;
}) => {
    try {
        const fn = httpsCallable(functions, 'startExperiment');
        const result = await fn(params);
        return result.data as { experimentId: string };
    } catch (error) {
        console.error("Failed to start experiment:", error);
        throw error;
    }
};

/**
 * Get experiments
 */
export const getExperiments = async (params?: {
    workspaceId?: string;
    status?: string;
}) => {
    try {
        const fn = httpsCallable(functions, 'getExperiments');
        const result = await fn(params || {});
        const data = result.data as { experiments: any[] };

        // Map backend data to frontend types
        const experiments: ActionExperiment[] = data.experiments.map(exp => ({
            ...exp,
            // Map metricsBefore to snapshot_before if missing
            snapshot_before: exp.snapshot_before || exp.metricsBefore || { cpa: 0, roas: 0, spend: 0, ctr: 0 },
            // Map outcome values
            outcome: exp.outcome === 'success' ? 'WIN' :
                exp.outcome === 'failure' ? 'LOSS' :
                    exp.outcome === 'neutral' ? 'NEUTRAL' : undefined
        }));

        return { experiments };
    } catch (error) {
        console.error("Failed to get experiments:", error);
        return { experiments: [] };
    }
};

/**
 * Helper: Format memory stats
 */
export const formatMemoryStats = (memory: UserMemory) => {
    const successRate = memory.successRate !== null
        ? `${Math.round(memory.successRate * 100)}% Success`
        : 'New';
    return `Used ${memory.usageCount} times • ${successRate}`;
};

/**
 * Helper: Format relative date
 */
export const formatRelativeDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
};

// Deprecated or Legacy functions (keep for compatibility)
export const trackUserAction = async (params: {
    actionType: string;
    contentType?: string;
    contentData?: any;
    promptUsed?: string;
    workspaceId?: string;
} | string, details?: any) => {
    // Handle both signatures for compatibility
    let payload: any = {};

    if (typeof params === 'string') {
        payload = { actionType: params, ...details };
    } else {
        payload = params;
    }

    const { actionType } = payload;

    // Only track implicit positive actions like 'download', 'save_report'
    // Do NOT track 'analysis_started' here anymore
    const validActions = ['download_report', 'export_csv', 'save_to_library', 'csv_export_pdf'];

    if (!validActions.includes(actionType)) return;

    try {
        const trackFn = httpsCallable(functions, 'trackUserAction');
        await trackFn(payload);
    } catch (err) {
        console.error("Failed to track action:", err);
    }
};