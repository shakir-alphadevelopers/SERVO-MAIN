// src/components/features/meta/ActionCenter/index.tsx
// Phase 3: Polish & Intelligence - Complete Action Center

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { ActionCenterAction } from '@/types';
import { applyActions, executeAction, revertSnapshot, ActionCenterError } from '@/services/api/actionCenterService';
import { useUndoState } from '@/hooks/useUndoState';
import { useOnboarding } from '@/hooks/useOnboarding';
import { useAnalytics } from '@/hooks/useAnalytics';

import { ActionCard } from './ActionCard';
import { ConfirmationModal } from './ConfirmationModal';
import { UndoToast } from './UndoToast';
import { StepIndicator } from './StepIndicator';
import { ImpactSimulator } from './ImpactSimulator';
import { FilterBar } from './FilterBar';
import { CampaignGroup } from './CampaignGroup';
import { UndoCenter } from './UndoCenter';
import { PartialFailureModal } from './PartialFailureModal';
import { OnboardingModal } from './OnboardingModal';
import { EmptyState } from './EmptyState';
import { SuccessAnimation } from './SuccessAnimation';
import { ActionHistory } from './ActionHistory';
import { SkeletonLoader } from './SkeletonLoader';

import { Zap, X, Sparkles, History, Shield, AlertTriangle, RefreshCw, Filter, AlertCircle } from 'lucide-react';

type Step = 'review' | 'select' | 'confirm' | 'applying' | 'done';
type SeverityFilter = 'all' | 'critical' | 'warning' | 'opportunity';

interface ActionCenterProps {
    actions: ActionCenterAction[];
    adAccountId: string;
    currentState?: {
        dailySpend: number;
        activeAds: number;
        avgCPA: number;
        optimizationScore: number;
    };
    isLoading?: boolean;
    error?: string;
    onClose?: () => void;
    onActionsApplied?: () => void;
    onRefresh?: () => void;
    // NEW: Filtering support
    filteredActionIds?: string[] | null;
    strategicActionTitle?: string;
    onClearFilter?: () => void;
}

interface CampaignGroupData {
    campaignId: string;
    campaignName: string;
    actions: ActionCenterAction[];
}

interface PartialFailureState {
    successfulActions: ActionCenterAction[];
    failedActions: { action: ActionCenterAction; error: { code: number; message: string } }[];
    snapshotId: string;
}

export function ActionCenter({
    actions,
    adAccountId,
    currentState,
    isLoading = false,
    error,
    onClose,
    onActionsApplied,
    onRefresh,
    filteredActionIds,
    strategicActionTitle,
    onClearFilter
}: ActionCenterProps) {
    // ⚠️ DEFENSIVE CHECK - log warning if adAccountId is missing
    useEffect(() => {
        if (!adAccountId) {
            console.warn('⚠️ ActionCenter: adAccountId prop is missing or empty!');
        }
    }, [adAccountId]);

    // Actions state
    const [availableActions, setAvailableActions] = useState<ActionCenterAction[]>(actions);

    // Selection state
    const [selectedActionIds, setSelectedActionIds] = useState<Set<string>>(new Set());

    // Expand state
    const [expandedActionIds, setExpandedActionIds] = useState<Set<string>>(new Set());
    const [expandedCampaigns, setExpandedCampaigns] = useState<Set<string>>(new Set(['all']));

    // Filter state
    const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');

    // UI state
    const [currentStep, setCurrentStep] = useState<Step>('review');
    const [isUndoCenterOpen, setIsUndoCenterOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [partialFailure, setPartialFailure] = useState<PartialFailureState | null>(null);
    const [applyingActionId, setApplyingActionId] = useState<string | null>(null);
    const [showSuccessAnimation, setShowSuccessAnimation] = useState(false);
    const [validationError, setValidationError] = useState<ActionCenterError | null>(null);
    const [staleData, setStaleData] = useState<any | null>(null); // New state for stale data warning

    // Hooks
    const { toastState, showUndoToast, hideUndoToast, getRemainingTime } = useUndoState();
    const { showWelcomeModal, markWelcomeSeen } = useOnboarding();
    const {
        track,
        trackActionExpanded,
        trackActionSelected,
        trackApplyStarted,
        trackApplySuccess,
        trackApplyFailure,
        events
    } = useAnalytics(adAccountId);

    // Initial load tracking
    useEffect(() => {
        console.log('🎯 ActionCenter MOUNTED with', actions.length, 'actions');
        console.log('🎯 ActionCenter raw actions:', JSON.stringify(actions, null, 2));

        // Debug: Check for malformed actions
        actions.forEach((action, idx) => {
            console.log(`🔍 Action ${idx}:`, {
                id: action.id,
                type: action.type,
                severity: action.severity,
                hasContext: !!action.context,
                adId: action.context?.ad_id,
                campaignId: action.context?.campaign_id,
                campaignName: action.context?.campaign_name,
                hasReasoning: !!action.confidence?.reasoning,
                hasConfidence: !!action.confidence,
                hasImpact: !!action.impact_prediction
            });

            // Warn about missing critical fields
            if (!action.context) {
                console.warn(`⚠️ Action ${idx} missing context object!`);
            }
            if (!action.context?.campaign_id) {
                console.warn(`⚠️ Action ${idx} missing context.campaign_id - will use 'uncategorized'`);
            }
        });

        track(events.ACTION_CENTER_OPENED, { action_count: actions.length });
        return () => track(events.ACTION_CENTER_CLOSED);
    }, []);

    // Update available actions when props change
    useEffect(() => {
        console.log('🎯 ActionCenter actions prop updated:', actions.length, 'actions');
        setAvailableActions(actions);
    }, [actions]);

    // Filter actions
    const filteredActions = useMemo(() => {
        return availableActions.filter(action => {
            if (!action?.context) return false; // Skip malformed actions

            // Strategic Action Link Filtering
            // Logic: If filteredActionIds is active (not null/undefined), ONLY show those actions.
            // If filteredActionIds is empty array [], show NO actions (user filtered to something with 0 actions).
            if (filteredActionIds !== null && filteredActionIds !== undefined) {
                if (!filteredActionIds.includes(action.id)) {
                    return false;
                }
            }

            if (severityFilter !== 'all' && action.severity !== severityFilter) return false;
            if (searchQuery) {
                const query = searchQuery.toLowerCase();
                const nameMatch = action.context.ad_name?.toLowerCase().includes(query) ||
                    action.context.adset_name?.toLowerCase().includes(query) ||
                    action.context.campaign_name?.toLowerCase().includes(query);

                if (!nameMatch) {
                    return false;
                }
            }
            return true;
        });
    }, [availableActions, severityFilter, searchQuery, filteredActionIds]);

    const isStrategicFiltered = filteredActionIds !== undefined && filteredActionIds !== null;

    // Group actions by campaign
    const groupedActions = useMemo<CampaignGroupData[]>(() => {
        const groups = new Map<string, CampaignGroupData>();

        for (const action of filteredActions) {
            const campaignId = action.context?.campaign_id || 'uncategorized';
            const campaignName = action.context?.campaign_name || 'Other';

            if (!groups.has(campaignId)) {
                groups.set(campaignId, { campaignId, campaignName, actions: [] });
            }
            groups.get(campaignId)!.actions.push(action);
        }

        // Sort by severity within each group
        const severityOrder = { critical: 0, warning: 1, opportunity: 2, info: 3 };
        return Array.from(groups.values()).map(group => ({
            ...group,
            actions: group.actions.sort((a, b) =>
                severityOrder[a.severity] - severityOrder[b.severity]
            )
        }));
    }, [filteredActions]);

    // Get selected actions
    const selectedActions = useMemo(() => {
        return availableActions.filter(a => selectedActionIds.has(a.id));
    }, [availableActions, selectedActionIds]);

    // Calculate summary for confirmation modal
    const summary = useMemo(() => {
        const pause = selectedActions.filter(a => a.type === 'PAUSE_AD').length;
        const unpause = selectedActions.filter(a => a.type === 'UNPAUSE_AD').length;
        const budget = selectedActions.filter(a => a.type === 'ADJUST_BUDGET').length;
        const savings = selectedActions.reduce((sum, a) => sum + (a.impact_prediction.daily_savings_estimate || 0), 0);
        const cost = selectedActions.reduce((sum, a) => sum + (a.impact_prediction.daily_cost_estimate || 0), 0);
        const score = selectedActions.reduce((sum, a) => sum + (a.impact_prediction.score_improvement_estimate || 0), 0);

        return {
            pauseCount: pause, unpauseCount: unpause, budgetAdjustCount: budget,
            totalDailySavings: savings, totalDailyCost: cost, totalScoreChange: score
        };
    }, [selectedActions]);

    // Update step based on selection
    const effectiveStep = useMemo<Step>(() => {
        if (currentStep === 'applying' || currentStep === 'done') return currentStep;
        if (isConfirmModalOpen) return 'confirm';
        if (selectedActionIds.size > 0) return 'select';
        return 'review';
    }, [currentStep, isConfirmModalOpen, selectedActionIds.size]);

    // Handlers
    const toggleActionSelection = useCallback((id: string) => {
        setSelectedActionIds(prev => {
            const next = new Set(prev);
            const isSelect = !next.has(id);
            if (isSelect) {
                next.add(id);
            } else {
                next.delete(id);
            }
            trackActionSelected(next.size);
            return next;
        });
    }, [trackActionSelected]);

    const toggleActionExpand = useCallback((id: string) => {
        setExpandedActionIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else {
                next.add(id);
                trackActionExpanded(id);
            }
            return next;
        });
    }, [trackActionExpanded]);

    const toggleCampaign = useCallback((id: string) => {
        setExpandedCampaigns(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const handleSelectAll = useCallback(() => {
        const allIds = new Set(filteredActions.map(a => a.id));
        setSelectedActionIds(allIds);
        trackActionSelected(allIds.size);
    }, [filteredActions, trackActionSelected]);

    const handleDeselectAll = useCallback(() => {
        setSelectedActionIds(new Set());
        trackActionSelected(0);
    }, [trackActionSelected]);

    const handleDismiss = useCallback((actionId: string) => {
        setAvailableActions(prev => prev.filter(a => a.id !== actionId));
        setSelectedActionIds(prev => {
            const next = new Set(prev);
            next.delete(actionId);
            return next;
        });
        track(events.ACTION_DISMISSED, { action_id: actionId });
    }, [track, events.ACTION_DISMISSED]);

    // Single Execute
    const handleExecuteAction = useCallback(async (action: ActionCenterAction, adjustedParams?: any) => {
        setApplyingActionId(action.id);
        track(events.ACTION_APPLY_CLICKED, { action_id: action.id, type: action.type });

        try {
            const result = await executeAction(action, adAccountId, adjustedParams);

            if (result.success) {
                trackApplySuccess(1, result.snapshotId!);

                showUndoToast(
                    result.snapshotId!,
                    `Applied: ${action.title}`,
                    30000,
                    [action.id]
                );

                // Remove from list
                setAvailableActions(prev => prev.filter(a => a.id !== action.id));
                setSelectedActionIds(prev => {
                    const next = new Set(prev);
                    next.delete(action.id);
                    return next;
                });

                onActionsApplied?.();
            } else {
                // Check specifically for STALE_DATA error from backend
                if (result.stale_errors && result.stale_errors.length > 0) {
                    const stale = result.stale_errors[0]; // Handle first one for single action
                    setStaleData(stale);
                    setIsConfirmModalOpen(true); // Open modal in stale mode
                    return; // Don't show generic error
                }

                setValidationError(new ActionCenterError(
                    result.error?.message || 'Action failed',
                    'EXECUTION_FAILED'
                ));
            }
        } catch (error: any) {
            console.error('Execute action failed:', error);
            setValidationError(new ActionCenterError(
                error.message,
                'EXECUTION_ERROR'
            ));
        } finally {
            setApplyingActionId(null);
        }
    }, [adAccountId, showUndoToast, onActionsApplied, track, events, trackApplySuccess]);

    // Batch apply
    const handleBatchApply = useCallback(async () => {
        setIsConfirmModalOpen(false);
        setValidationError(null); // Clear previous errors
        setCurrentStep('applying');
        trackApplyStarted(selectedActions.length, selectedActions.map(a => a.type));

        try {
            const result = await applyActions(selectedActions, adAccountId);

            // ⚠️ CHECK FOR VALIDATION ERROR
            if (result.error) {
                console.error('Validation error:', result.error);
                setValidationError(result.error);
                trackApplyFailure(result.error.message);
                setCurrentStep('review');
                return;
            }

            if (result.success) {
                trackApplySuccess(selectedActions.length, result.snapshotId!);
                setCurrentStep('done');
                setShowSuccessAnimation(true);

                showUndoToast(
                    result.snapshotId!,
                    `${selectedActions.length} changes applied successfully`,
                    30000,
                    selectedActions.map(a => a.id)
                );

                // Remove applied actions matches used in toast

                // Remove applied actions from available
                setAvailableActions(prev => prev.filter(a => !selectedActionIds.has(a.id)));
                setSelectedActionIds(new Set());

                onActionsApplied?.();
                setTimeout(() => setCurrentStep('review'), 2000);
            } else {
                // Check for partial success
                const successful = result.results.filter(r => r.success);
                const failed = result.results.filter(r => !r.success);

                if (successful.length > 0 && failed.length > 0) {
                    track(events.BATCH_APPLY_PARTIAL, {
                        success_count: successful.length,
                        fail_count: failed.length
                    });

                    setPartialFailure({
                        successfulActions: selectedActions.filter(a =>
                            successful.some(r => r.action_id === a.id)
                        ),
                        failedActions: failed.map(f => ({
                            action: selectedActions.find(a => a.id === f.action_id)!,
                            error: f.error!
                        })),
                        snapshotId: result.snapshotId!
                    });
                } else {
                    const errorMsg = 'All changes failed. Please try again.';
                    trackApplyFailure(errorMsg);
                    showUndoToast('', errorMsg);
                }
                setCurrentStep('review');
            }
        } catch (error: any) {
            console.error('Batch apply failed:', error);

            // Handle ActionCenterError from service
            if (error.code === 'MISSING_AD_ACCOUNT_ID' || error.code === 'INVALID_AD_ACCOUNT_ID_FORMAT') {
                setValidationError(new ActionCenterError(
                    error.message,
                    error.code,
                    error.fixSuggestion || 'Please reload the page and try again'
                ));
            }

            trackApplyFailure(error.message);
            setCurrentStep('review');
        }
    }, [selectedActions, adAccountId, selectedActionIds, showUndoToast, onActionsApplied, track, events, trackApplyStarted, trackApplySuccess, trackApplyFailure]);

    // Handle Stale Data "Execute Anyway"
    const handleConfirmStaleRetry = useCallback(async () => {
        if (!staleData) return;

        setIsConfirmModalOpen(false);
        const actionId = staleData.action_id;
        const actionToRetry = availableActions.find(a => a.id === actionId);

        if (!actionToRetry) {
            setStaleData(null);
            return;
        }

        console.log('🔄 Retrying stale action with live budget:', staleData.live_budget);

        // Recalculate based on live budget
        const newBase = staleData.live_budget;
        const changePercent = (actionToRetry.params as any).change_percent;
        const newBudget = changePercent
            ? newBase * (1 + (changePercent / 100))
            : (actionToRetry.params as any).new_budget; // Fallback if no percent

        const updatedParams = {
            ...actionToRetry.params,
            current_budget: newBase,
            new_budget: newBudget
        };

        setStaleData(null); // Clear stale state
        await handleExecuteAction(actionToRetry, updatedParams);
    }, [staleData, availableActions, handleExecuteAction]);

    // Handle undo
    const handleUndo = useCallback(async () => {
        if (!toastState?.snapshotId) return;
        track(events.UNDO_CLICKED, { snapshot_id: toastState.snapshotId });
        await revertSnapshot(toastState.snapshotId);
        track(events.UNDO_SUCCESS, { snapshot_id: toastState.snapshotId });
        hideUndoToast();
    }, [toastState?.snapshotId, hideUndoToast, track, events]);

    // Partial failure handlers
    const handleKeepSuccessful = useCallback(() => {
        if (!partialFailure) return;
        setAvailableActions(prev => prev.filter(a =>
            !partialFailure.successfulActions.some(s => s.id === a.id)
        ));
        setSelectedActionIds(new Set());
        showUndoToast(partialFailure.snapshotId, `${partialFailure.successfulActions.length} changes applied`);
        setPartialFailure(null);
    }, [partialFailure, showUndoToast]);

    const handleRevertAll = useCallback(async () => {
        if (!partialFailure) return;
        await revertSnapshot(partialFailure.snapshotId);
        setPartialFailure(null);
    }, [partialFailure]);

    // Loading state
    if (isLoading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-slate-100 rounded-lg animate-pulse" />
                    <div className="space-y-2">
                        <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" />
                        <div className="h-3 w-48 bg-slate-100 rounded animate-pulse" />
                    </div>
                </div>
                <SkeletonLoader count={3} />
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200">
                <EmptyState
                    type="error"
                    errorMessage={error}
                    onRefresh={onRefresh}
                />
            </div>
        );
    }

    // Empty state
    if (availableActions.length === 0 && !toastState?.isVisible) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200">
                <EmptyState
                    type={actions.length > 0 ? "all_dismissed" : "no_actions"}
                    onViewHistory={() => setIsHistoryOpen(true)}
                    onRefresh={onRefresh}
                />

                {/* Still allow accessing history via empty state */}
                <ActionHistory
                    isOpen={isHistoryOpen}
                    adAccountId={adAccountId}
                    onClose={() => setIsHistoryOpen(false)}
                />
            </div>
        );
    }

    return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden relative">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-amber-100 rounded-lg">
                        <Zap className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Action Center</h2>
                        <p className="text-xs text-slate-500">
                            {availableActions.length} recommendation{availableActions.length !== 1 ? 's' : ''}
                        </p>
                    </div>
                    <StepIndicator currentStep={effectiveStep} />
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setIsHistoryOpen(true)}
                        className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                        aria-label="View history"
                    >
                        <History className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setIsUndoCenterOpen(true)}
                        className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                        aria-label="Undo recent actions"
                    >
                        <div className="translate-y-[1px]">
                            <History className="w-5 h-5 opacity-60" /> {/* Reusing icon, maybe diff one? */}
                        </div>
                    </button>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-white transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Trust badge */}
            <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-medium text-blue-700">
                    Explainable AI — You're always in control
                </span>
            </div>

            {/* Validation Error Banner */}
            {validationError && (
                <div className="mx-4 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <h4 className="font-medium text-red-800">
                                {validationError.code === 'MISSING_AD_ACCOUNT_ID'
                                    ? 'Ad Account Not Selected'
                                    : 'Configuration Error'}
                            </h4>
                            <p className="text-sm text-red-600 mt-1">
                                {validationError.message}
                            </p>
                            {validationError.fixSuggestion && (
                                <p className="text-sm text-red-500 mt-2">
                                    💡 {validationError.fixSuggestion}
                                </p>
                            )}
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => {
                                    setValidationError(null);
                                    onRefresh?.();
                                }}
                                className="px-3 py-1.5 text-sm font-medium text-red-700 hover:text-red-800 
                                         bg-red-100 hover:bg-red-200 rounded-md transition-colors
                                         flex items-center gap-1"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Reload
                            </button>
                            <button
                                onClick={() => setValidationError(null)}
                                className="px-3 py-1.5 text-sm text-red-600 hover:text-red-700"
                            >
                                Dismiss
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Impact Simulator */}
            <div className="p-4 border-b border-slate-100">
                <ImpactSimulator currentState={currentState} selectedActions={selectedActions} />
            </div>

            {/* Strategic Filter Banner */}
            {isStrategicFiltered && (
                <div className="mx-4 mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Filter className="w-4 h-4 text-blue-600" />
                            <span className="text-sm font-medium text-blue-800">
                                {strategicActionTitle
                                    ? <span>Showing actions for: <strong>"{strategicActionTitle}"</strong></span>
                                    : `Filtered: ${filteredActionIds?.length} actions`
                                }
                            </span>
                        </div>
                        <button
                            onClick={onClearFilter}
                            className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 bg-white/50 hover:bg-white px-2 py-1 rounded-md transition-all"
                        >
                            <X className="w-3 h-3" />
                            Show All Actions
                        </button>
                    </div>
                </div>
            )}

            {/* Empty state when filter returns no results */}
            {isStrategicFiltered && filteredActions.length === 0 && (
                <div className="mx-4 mt-4 p-8 text-center bg-slate-50 rounded-lg border border-slate-100">
                    <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-slate-600 font-medium">No executable actions found for this strategic recommendation.</p>
                    <button
                        onClick={onClearFilter}
                        className="mt-4 text-blue-600 hover:text-blue-800 font-bold text-sm"
                    >
                        View all actions
                    </button>
                </div>
            )}

            {/* Filter Bar */}
            <div className="px-4 pt-4">
                <FilterBar
                    severityFilter={severityFilter}
                    searchQuery={searchQuery}
                    totalActions={filteredActions.length}
                    selectedCount={selectedActionIds.size}
                    onSeverityChange={(f) => setSeverityFilter(f as SeverityFilter)}
                    onSearchChange={setSearchQuery}
                    onSelectAll={handleSelectAll}
                    onDeselectAll={handleDeselectAll}
                />
            </div>

            {/* Action list by campaign */}
            <div className="p-4 max-h-[700px] overflow-y-auto">
                {groupedActions.map(group => (
                    <CampaignGroup
                        key={group.campaignId}
                        campaignName={group.campaignName}
                        campaignId={group.campaignId}
                        actions={group.actions}
                        isExpanded={expandedCampaigns.has(group.campaignId) || expandedCampaigns.has('all')}
                        selectedActionIds={selectedActionIds}
                        expandedActionIds={expandedActionIds}
                        applyingActionId={applyingActionId}
                        onToggle={() => toggleCampaign(group.campaignId)}
                        onSelectAction={toggleActionSelection}
                        onExpandAction={toggleActionExpand}
                        onDismissAction={handleDismiss}
                        onExecuteAction={handleExecuteAction}
                    />
                ))}
            </div>

            {/* Footer */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                <span className="text-sm text-slate-600">
                    {selectedActionIds.size > 0
                        ? `${selectedActionIds.size} selected`
                        : 'Select actions to apply'
                    }
                </span>

                <div className="flex items-center gap-3 text-xs text-slate-400 mr-2">
                    <span className="hidden sm:inline">You're in control</span>
                </div>

                <button
                    onClick={() => setIsConfirmModalOpen(true)}
                    disabled={selectedActionIds.size === 0 || currentStep === 'applying'}
                    className={`
                        px-4 py-2 rounded-lg font-semibold text-sm transition-all
                        ${selectedActionIds.size > 0
                            ? 'bg-amber-500 text-white hover:bg-amber-600'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }
                    `}
                >
                    {currentStep === 'applying' ? 'Applying...' : `Apply ${selectedActionIds.size > 0 ? `${selectedActionIds.size} ` : ''}Changes`}
                </button>
            </div>

            {/* Modals & Overlays */}
            <ConfirmationModal
                isOpen={isConfirmModalOpen}
                actions={selectedActions.length > 0 ? selectedActions : (staleData ? [availableActions.find(a => a.id === staleData.action_id)!].filter(Boolean) : [])}
                summary={summary}
                onConfirm={staleData ? handleConfirmStaleRetry : handleBatchApply}
                onCancel={() => {
                    setIsConfirmModalOpen(false);
                    setStaleData(null);
                }}
                isExecuting={applyingActionId === 'batch' || (!!staleData && !!applyingActionId)}
                staleData={staleData}
                action={staleData ? availableActions.find(a => a.id === staleData.action_id) : undefined}
            />

            {partialFailure && (
                <PartialFailureModal
                    isOpen={true}
                    successfulActions={partialFailure.successfulActions}
                    failedActions={partialFailure.failedActions}
                    snapshotId={partialFailure.snapshotId}
                    onKeepSuccessful={handleKeepSuccessful}
                    onRevertAll={handleRevertAll}
                    onClose={() => setPartialFailure(null)}
                />
            )}

            <UndoCenter
                isOpen={isUndoCenterOpen}
                adAccountId={adAccountId}
                onClose={() => setIsUndoCenterOpen(false)}
                onRevert={onActionsApplied}
            />

            <ActionHistory
                isOpen={isHistoryOpen}
                adAccountId={adAccountId}
                onClose={() => setIsHistoryOpen(false)}
            />

            {/* Success Animation */}
            <SuccessAnimation
                isVisible={showSuccessAnimation}
                onComplete={() => setShowSuccessAnimation(false)}
            />

            {/* Undo Toast (with feedback) */}
            {toastState?.isVisible && (
                <UndoToast
                    isVisible={true}
                    message={toastState.message}
                    snapshotId={toastState.snapshotId}
                    duration={getRemainingTime()}
                    actionIds={toastState.actionIds || []} // Assuming we store actionIds in toastState now?
                    adAccountId={adAccountId}
                    onUndo={handleUndo}
                    onDismiss={hideUndoToast}
                />
            )}

            {/* Onboarding */}
            <OnboardingModal
                isOpen={showWelcomeModal}
                onComplete={markWelcomeSeen}
            />
        </div>
    );
}

export default ActionCenter;
