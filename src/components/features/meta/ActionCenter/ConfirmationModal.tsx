import React from 'react';
import { AlertTriangle, Layers, TrendingUp, TrendingDown, DollarSign, Check } from 'lucide-react';
import { ActionCenterAction } from '@/types/actionCenter';

interface BatchSummary {
    pauseCount: number;
    unpauseCount: number;
    budgetAdjustCount: number;
    totalDailySavings: number;
    totalDailyCost: number;
    totalScoreChange: number;
}

interface ConfirmationModalProps {
    isOpen: boolean;
    action?: ActionCenterAction; // Single mode
    actions?: ActionCenterAction[]; // Batch mode
    summary?: BatchSummary | null;
    adjustedBudget?: number | null;
    onConfirm: () => void;
    onCancel: () => void;
    isExecuting: boolean;
    staleData?: {
        action_id: string;
        live_budget: number;
        expected_budget: number;
        message: string;
    };
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    isOpen,
    action,
    actions,
    summary,
    adjustedBudget,
    onConfirm,
    onCancel,
    isExecuting,
    staleData
}) => {
    if (!isOpen) return null;

    // --- Stale Data Warning Mode ---
    if (staleData && action) {
        const { live_budget, expected_budget } = staleData;
        const currency = (action.params as any).currency || '€';
        const newBudgetFromLive = action.params.change_percent
            ? live_budget * (1 + (action.params.change_percent / 100))
            : action.params.new_budget; // Fallback if no percent

        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                <div className="bg-white rounded-xl shadow-xl max-w-md w-full border-2 border-amber-400">
                    <div className="p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-amber-100 rounded-full">
                                <AlertTriangle className="w-6 h-6 text-amber-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Budget Changed!</h3>
                                <p className="text-sm text-gray-500">Live data differs from your analysis.</p>
                            </div>
                        </div>

                        <div className="space-y-4 mb-6">
                            <p className="text-sm text-gray-600">
                                While you were analyzing, the budget for <strong>{action.target?.name}</strong> changed in Meta.
                            </p>

                            <div className="grid grid-cols-2 gap-4 text-center">
                                <div className="p-3 bg-gray-50 rounded border border-gray-200 opacity-60">
                                    <div className="text-xs text-gray-500">Analysis Used</div>
                                    <div className="font-mono font-medium text-gray-700 line-through">
                                        {currency}{expected_budget}
                                    </div>
                                </div>
                                <div className="p-3 bg-amber-50 rounded border border-amber-200">
                                    <div className="text-xs text-amber-700 font-bold">Live Now</div>
                                    <div className="font-mono font-bold text-amber-700">
                                        {currency}{live_budget}
                                    </div>
                                </div>
                            </div>

                            <div className="text-sm bg-blue-50 p-3 rounded-lg text-blue-800">
                                <strong>Recommendation:</strong> Use the live budget as the new base.
                                <div className="mt-1 flex items-center justify-between text-xs">
                                    <span>New Target:</span>
                                    <span className="font-bold">{currency}{newBudgetFromLive?.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={onCancel} // Cancel = Re-run Analysis (effectively)
                                disabled={isExecuting}
                                className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={onConfirm}
                                disabled={isExecuting}
                                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 disabled:opacity-50"
                            >
                                {isExecuting ? 'Updating...' : 'Update & Execute'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const isBatch = !!actions && actions.length > 1;

    // --- Single Action Mode ---
    if (!isBatch && action) {
        const { safeguards, params } = action;

        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
                    {/* Header */}
                    <div className="flex items-center gap-3 p-4 border-b">
                        <div className="p-2 bg-amber-100 rounded-full">
                            <AlertTriangle className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-gray-900">Confirm Action</h3>
                            <p className="text-sm text-gray-500">{safeguards?.confirmation_reason}</p>
                        </div>
                    </div>

                    {/* Exact changes list - shows specific ad/campaign names */}
                    <div className="bg-slate-100 rounded-xl p-3 mb-4 max-h-[200px] overflow-y-auto">
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2 flex items-center gap-1">
                            <Layers className="w-3 h-3" />
                            What this will change in your Meta account:
                        </h3>
                        <div className="space-y-2">
                            {actions?.slice(0, 10).map((action, idx) => (
                                <div key={action.id || idx} className="flex items-start gap-2 text-xs">
                                    <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center mt-0.5 ${action.type === 'PAUSE_AD' ? 'bg-red-100 text-red-600' :
                                        action.type === 'UNPAUSE_AD' ? 'bg-green-100 text-green-600' :
                                            'bg-blue-100 text-blue-600'
                                        }`}>
                                        {action.type === 'PAUSE_AD' ? <TrendingDown className="w-2.5 h-2.5" /> :
                                            action.type === 'UNPAUSE_AD' ? <TrendingUp className="w-2.5 h-2.5" /> :
                                                <TrendingUp className="w-2.5 h-2.5" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium text-slate-700 truncate" title={action.target?.name}>
                                            {action.target?.name || 'Unknown target'}
                                        </div>
                                        <div className="text-slate-400">
                                            {action.type === 'PAUSE_AD' && 'Status: ACTIVE → PAUSED'}
                                            {action.type === 'UNPAUSE_AD' && 'Status: PAUSED → ACTIVE'}
                                            {action.type === 'ADJUST_BUDGET' && action.params?.new_budget &&
                                                `Budget: ${action.params.currency || '€'}${action.params.current_budget || '?'} → ${action.params.currency || '€'}${action.params.new_budget}`}
                                            {action.type === 'ADJUST_BUDGET' && !action.params?.new_budget && 'Budget will be adjusted'}
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {actions && actions.length > 10 && (
                                <div className="text-xs text-slate-400 text-center pt-1">
                                    ... and {actions.length - 10} more changes
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Impact summary */}
                    <div className="bg-slate-50 rounded-xl p-4 mb-4">
                        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">
                            Total Impact
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            {summary?.totalDailySavings !== undefined && summary.totalDailySavings > 0 && (
                                <div>
                                    <div className="text-lg font-bold text-green-600">€{summary.totalDailySavings}</div>
                                    <div className="text-xs text-slate-500">Daily savings</div>
                                </div>
                            )}
                            {summary?.totalDailyCost !== undefined && summary.totalDailyCost > 0 && (
                                <div>
                                    <div className="text-lg font-bold text-blue-600">€{summary.totalDailyCost}</div>
                                    <div className="text-xs text-slate-500">Daily investment</div>
                                </div>
                            )}
                        </div>
                    </div>

                    {action.type === 'ADJUST_BUDGET' && (
                        <div className="p-3 bg-blue-50 rounded-lg">
                            <div className="text-xs text-blue-600 font-medium">Budget Change</div>
                            <div className="flex items-center justify-between mt-1">
                                <span className="text-gray-600">
                                    {(params as any).currency || '€'}{(params as any).current_budget || 0}
                                </span>
                                <span className="text-gray-400">→</span>
                                <span className="font-semibold text-blue-600">
                                    {(params as any).currency || '€'}{adjustedBudget ?? (params as any).new_budget ?? 0}
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Warnings */}
                    {safeguards?.warnings?.length > 0 && (
                        <div className="space-y-2">
                            {safeguards.warnings.map((warning, i) => (
                                <div key={i} className="flex items-start gap-2 p-2 bg-amber-50 rounded text-sm text-amber-700">
                                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                    <span>{warning}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {safeguards?.reversible && (
                        <p className="text-xs text-gray-500 text-center">
                            This action can be reverted if needed.
                        </p>
                    )}

                    {/* Footer */}
                    <div className="flex gap-3 p-4 border-t bg-gray-50 rounded-b-xl">
                        <button
                            onClick={onCancel}
                            disabled={isExecuting}
                            className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={isExecuting}
                            className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            {isExecuting ? 'Executing...' : 'Confirm & Execute'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // --- Batch Mode ---
    if (isBatch && summary) {
        return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
                    <div className="p-6">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-3 bg-blue-100 rounded-full">
                                <Layers className="w-6 h-6 text-blue-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-gray-900">
                                    Apply {actions?.length} Actions
                                </h3>
                                <p className="text-sm text-gray-500">
                                    Review the summary of changes below.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="p-4 bg-green-50 rounded-lg border border-green-100">
                                <div className="flex items-center gap-2 mb-2 text-green-700">
                                    <TrendingUp className="w-4 h-4" />
                                    <span className="font-medium">Savings</span>
                                </div>
                                <div className="text-2xl font-bold text-green-800">
                                    €{summary.totalDailySavings.toFixed(2)}
                                    <span className="text-sm font-normal text-green-600 ml-1">/day</span>
                                </div>
                            </div>

                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                                <div className="flex items-center gap-2 mb-2 text-blue-700">
                                    <DollarSign className="w-4 h-4" />
                                    <span className="font-medium">Investment</span>
                                </div>
                                <div className="text-2xl font-bold text-blue-800">
                                    €{summary.totalDailyCost.toFixed(2)}
                                    <span className="text-sm font-normal text-blue-600 ml-1">/day</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3 mb-6">
                            <h4 className="font-medium text-gray-900">Action Types</h4>
                            <div className="grid grid-cols-3 gap-2 text-sm">
                                {summary.pauseCount > 0 && (
                                    <div className="px-3 py-2 bg-gray-50 rounded border border-gray-200">
                                        <span className="font-semibold">{summary.pauseCount}</span> Pauses
                                    </div>
                                )}
                                {summary.unpauseCount > 0 && (
                                    <div className="px-3 py-2 bg-gray-50 rounded border border-gray-200">
                                        <span className="font-semibold">{summary.unpauseCount}</span> Resumes
                                    </div>
                                )}
                                {summary.budgetAdjustCount > 0 && (
                                    <div className="px-3 py-2 bg-gray-50 rounded border border-gray-200">
                                        <span className="font-semibold">{summary.budgetAdjustCount}</span> Budget Changes
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={onCancel}
                                disabled={isExecuting}
                                className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={onConfirm}
                                disabled={isExecuting}
                                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 shadow-sm"
                            >
                                {isExecuting ? 'Applying...' : `Apply ${actions?.length} Actions`}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return null;
};
