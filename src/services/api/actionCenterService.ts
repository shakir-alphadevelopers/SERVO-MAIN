// src/services/api/actionCenterService.ts
// Service layer for Action Center Cloud Functions

import { getFunctions, httpsCallable } from 'firebase/functions';
import { ActionCenterAction, ActionSnapshot, ActionHistoryEntry } from '@/types';

const functions = getFunctions();

// ============================================
// VALIDATION
// ============================================

export class ActionCenterError extends Error {
    code: string;
    field?: string;
    fixSuggestion?: string;

    constructor(message: string, code: string, fixSuggestion?: string, field?: string) {
        super(message);
        this.name = 'ActionCenterError';
        this.code = code;
        this.field = field;
        this.fixSuggestion = fixSuggestion;
    }
}

function validateAdAccountId(adAccountId: string | undefined | null): void {
    if (!adAccountId) {
        throw new ActionCenterError(
            'No ad account selected',
            'MISSING_AD_ACCOUNT_ID',
            'Please select an ad account from the dropdown or reload the page',
            'ad_account_id'
        );
    }

    const cleanId = String(adAccountId).replace(/^act_/, '');
    if (!/^\d+$/.test(cleanId)) {
        throw new ActionCenterError(
            'Invalid ad account format',
            'INVALID_AD_ACCOUNT_ID_FORMAT',
            'Please re-select your ad account',
            'ad_account_id'
        );
    }
}

// ============================================
// TYPES
// ============================================

export interface CreateSnapshotRequest {
    actions: ActionCenterAction[];
    ad_account_id: string;
}

export interface CreateSnapshotResponse {
    snapshot_id: string;
    batch_id: string;
    changes_count: number;
    stale_errors?: {
        action_id: string;
        error: string;
        message: string;
        live_budget: number;
        expected_budget: number;
    }[];
}

export interface ExecuteActionsRequest {
    actions: ActionCenterAction[];
    snapshot_id: string;
    ad_account_id: string;
}

export interface ExecuteActionsResponse {
    success: boolean;
    results: {
        action_id: string;
        target_id: string;
        success: boolean;
        error?: { code: number; message: string };
    }[];
    snapshot_id: string;
    summary: {
        total: number;
        succeeded: number;
        failed: number;
    };
}

export interface RevertSnapshotRequest {
    snapshot_id: string;
}

export interface RevertSnapshotResponse {
    success: boolean;
    reverted_count: number;
    results: {
        target_id: string;
        success: boolean;
        error?: { code: number; message: string };
    }[];
}

// ============================================
// SERVICE FUNCTIONS
// ============================================

/**
 * Create a snapshot of current state before applying changes
 * This enables undo functionality
 */
export async function createSnapshot(
    actions: ActionCenterAction[],
    adAccountId: string
): Promise<CreateSnapshotResponse> {
    const createSnapshotFn = httpsCallable<CreateSnapshotRequest, CreateSnapshotResponse>(
        functions,
        'createSnapshot'
    );

    const result = await createSnapshotFn({
        actions,
        ad_account_id: adAccountId
    });

    return result.data;
}

/**
 * Execute actions via Meta API
 * Must be called after createSnapshot
 */
export async function executeActions(
    actions: ActionCenterAction[],
    snapshotId: string,
    adAccountId: string
): Promise<ExecuteActionsResponse> {
    const executeActionsFn = httpsCallable<ExecuteActionsRequest, ExecuteActionsResponse>(
        functions,
        'executeMetaActions'
    );

    const result = await executeActionsFn({
        actions,
        snapshot_id: snapshotId,
        ad_account_id: adAccountId
    });

    return result.data;
}

/**
 * Revert changes using snapshot
 * Available for 24 hours after execution
 */
export async function revertSnapshot(snapshotId: string): Promise<RevertSnapshotResponse> {
    const revertSnapshotFn = httpsCallable<RevertSnapshotRequest, RevertSnapshotResponse>(
        functions,
        'revertSnapshot'
    );

    const result = await revertSnapshotFn({
        snapshot_id: snapshotId
    });

    return result.data;
}

/**
 * Execute a single action immediately (V3)
 */
export async function executeAction(
    action: ActionCenterAction,
    adAccountId: string,
    adjustedParams?: any
): Promise<{ success: boolean; snapshotId?: string; error?: any; stale_errors?: any[] }> {
    try {
        console.log('🚀 Executing single action:', action.id, adjustedParams);

        // 1. Prepare action with adjusted params if any
        const actionToExecute = {
            ...action,
            params: adjustedParams ? { ...action.params, ...adjustedParams } : action.params
        };

        // 2. Client-side safeguard check (optional double-check)
        if (action.safeguards?.blocked) {
            throw new Error(`Action blocked: ${action.safeguards.block_reason}`);
        }

        // 3. Create snapshot first (for undo)
        // We reuse createSnapshot but pass only one action
        console.log('📸 Creating snapshot for single action...');
        const snapshotFunction = httpsCallable(functions, 'createSnapshot');
        const snapshotResult = await snapshotFunction({
            actions: [actionToExecute],
            ad_account_id: adAccountId
        });
        const { snapshot_id, stale_errors } = snapshotResult.data as any;

        // CHECK FOR STALE ERRORS
        if (stale_errors && stale_errors.length > 0) {
            console.warn('🛑 Snapshot creation flagged stale data:', stale_errors);
            return {
                success: false,
                stale_errors
            };
        }

        // 4. Execute action
        console.log('⚡ Calling executeMetaActions...');
        const executeFunction = httpsCallable(functions, 'executeMetaActions');
        const executeResult = await executeFunction({
            actions: [actionToExecute],
            snapshot_id,
            ad_account_id: adAccountId
        });

        const data = executeResult.data as any;
        console.log('✅ Single Execution Result:', data);

        if (!data.success) {
            // Check for specific error in the first result
            const error = data.results?.[0]?.error;
            throw new Error(error?.message || 'Failed to execute action');
        }

        return { success: true, snapshotId: snapshot_id };

    } catch (error: any) {
        console.error('❌ Execute Action Failed:', error);
        return {
            success: false,
            error: new ActionCenterError(
                error.message || 'Failed to execute action',
                error.code || 'EXECUTION_FAILED'
            )
        };
    }
}

/**
 * Full apply flow: create snapshot + execute actions
 * Returns snapshot_id for undo capability
 */
export async function applyActions(
    actions: ActionCenterAction[],
    adAccountId: string
): Promise<{
    success: boolean;
    snapshotId: string;
    results: ExecuteActionsResponse['results'];
    summary: ExecuteActionsResponse['summary'];
    error?: ActionCenterError;
}> {
    // ⚠️ PRE-FLIGHT VALIDATION - catches error before API call
    try {
        validateAdAccountId(adAccountId);
    } catch (error) {
        if (error instanceof ActionCenterError) {
            return {
                success: false,
                snapshotId: '',
                results: [],
                summary: { total: actions.length, succeeded: 0, failed: actions.length },
                error
            };
        }
        throw error;
    }

    if (!actions || actions.length === 0) {
        return {
            success: false,
            snapshotId: '',
            results: [],
            summary: { total: 0, succeeded: 0, failed: 0 },
            error: new ActionCenterError(
                'No actions to apply',
                'NO_ACTIONS',
                'Please select at least one action'
            )
        };
    }

    // Step 1: Create snapshot (captures old values)
    const snapshot = await createSnapshot(actions, adAccountId);

    // Step 2: Execute actions
    const executeResult = await executeActions(actions, snapshot.snapshot_id, adAccountId);

    return {
        success: executeResult.success,
        snapshotId: snapshot.snapshot_id,
        results: executeResult.results,
        summary: executeResult.summary
    };
}

/**
 * Get all revertible snapshots for Undo Center
 * Returns snapshots that are still within the 24-hour window
 */
export async function getRevertibleSnapshots(
    adAccountId: string
): Promise<ActionSnapshot[]> {
    const getSnapshotsFn = httpsCallable<{ ad_account_id: string }, ActionSnapshot[]>(
        functions,
        'getRevertibleSnapshots'
    );

    const result = await getSnapshotsFn({ ad_account_id: adAccountId });
    return result.data;
}

/**
 * Submit user feedback for recommendations
 */
export async function submitFeedback(params: {
    snapshot_id: string;
    action_ids: string[];
    rating: 'negative' | 'neutral' | 'positive';
    action_types?: string[];
    confidence_scores?: number[];
    ad_account_id: string;
}): Promise<{ success: boolean }> {
    const submitFeedbackFn = httpsCallable<typeof params, { success: boolean }>(
        functions,
        'submitFeedback'
    );

    const result = await submitFeedbackFn(params);
    return result.data;
}

/**
 * Get action history with pagination
 */
export async function getActionHistory(
    adAccountId: string,
    options?: {
        limit?: number;
        startAfter?: string;
    }
): Promise<{
    entries: ActionHistoryEntry[];
    hasMore: boolean;
    nextCursor?: string;
}> {
    const getHistoryFn = httpsCallable<
        { ad_account_id: string; limit?: number; start_after?: string },
        { entries: ActionHistoryEntry[]; has_more: boolean; next_cursor?: string }
    >(
        functions,
        'getActionHistory'
    );

    const result = await getHistoryFn({
        ad_account_id: adAccountId,
        limit: options?.limit,
        start_after: options?.startAfter
    });

    return {
        entries: result.data.entries,
        hasMore: result.data.has_more,
        nextCursor: result.data.next_cursor
    };
}


