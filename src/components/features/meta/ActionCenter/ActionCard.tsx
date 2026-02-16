import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, TrendingUp, ChevronDown, ChevronUp, Undo2, AlertTriangle } from 'lucide-react';
import { ActionCenterAction } from '@/types/actionCenter';
import { ConfidenceBadge } from './ConfidenceBadge';
import { MiniChart } from './MiniChart';
import { SafeguardWarnings } from './SafeguardWarnings';
import { BudgetSlider } from './BudgetSlider';
import { ConfirmationModal } from './ConfirmationModal';

interface ActionCardProps {
    action: ActionCenterAction;
    onExecute: (action: ActionCenterAction, adjustedParams?: any) => Promise<void>;
    onDismiss: (actionId: string) => void;
    isExecuting?: boolean;
    selectable?: boolean;
    isSelected?: boolean;
    onToggleSelection?: () => void;
}

const SEVERITY_STYLES = {
    critical: 'border-l-red-500 bg-red-50/30',
    warning: 'border-l-amber-500 bg-amber-50/30',
    opportunity: 'border-l-green-500 bg-green-50/30',
    info: 'border-l-blue-500 bg-blue-50/30'
};

const ACTION_ICONS = {
    PAUSE_AD: Pause,
    UNPAUSE_AD: Play,
    ADJUST_BUDGET: TrendingUp,
    SCALE_CAMPAIGN: TrendingUp
};

export const ActionCard: React.FC<ActionCardProps> = ({
    action,
    onExecute,
    onDismiss,
    isExecuting = false,
    selectable = false,
    isSelected = false,
    onToggleSelection
}) => {
    const [expanded, setExpanded] = useState(false);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [adjustedBudget, setAdjustedBudget] = useState<number | null>(null);
    const [validationError, setValidationError] = useState<string | null>(null);

    const {
        id,
        type,
        severity,
        title,
        description,
        confidence,
        impact_prediction,
        context,
        metrics_evidence,
        chart_data,
        params,
        safeguards
    } = action;

    const Icon = ACTION_ICONS[type] || TrendingUp;
    const isBlocked = safeguards?.blocked;
    const needsConfirmation = safeguards?.requires_confirmation;

    const handleExecuteClick = () => {
        if (isBlocked) return;

        // Pre-flight Validation for Budget Actions
        if (['ADJUST_BUDGET', 'SCALE_CAMPAIGN', 'INCREASE_BUDGET', 'DECREASE_BUDGET'].includes(type)) {
            const isExecutionBlocked = context?.execution_blocked;
            // If strictly blocked by analysis AND user hasn't manually set a budget via slider
            if (isExecutionBlocked && adjustedBudget === null) {
                setValidationError("Budget data unavailable — use the slider to set a target budget manually.");
                setExpanded(true); // Open card so they can see slider
                return;
            }
        }

        setValidationError(null);

        if (needsConfirmation) {
            setShowConfirmModal(true);
        } else {
            executeAction();
        }
    };

    const executeAction = async () => {
        const finalParams = adjustedBudget !== null
            ? { ...params, new_budget: adjustedBudget }
            : params;

        await onExecute(action, finalParams);
        setShowConfirmModal(false);
    };

    return (
        <>
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`relative border-l-4 rounded-lg shadow-sm bg-white ${SEVERITY_STYLES[severity]} ${isBlocked ? 'opacity-60' : ''}`}
            >
                {/* Header */}
                <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                        {/* Left: Checkbox + Icon + Title */}
                        <div className="flex items-start gap-3 flex-1">
                            {selectable && (
                                <div className="pt-1">
                                    <input
                                        type="checkbox"
                                        checked={isSelected}
                                        onChange={onToggleSelection}
                                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500 cursor-pointer"
                                    />
                                </div>
                            )}

                            <div className={`p-2 rounded-lg ${severity === 'critical' ? 'bg-red-100' : severity === 'warning' ? 'bg-amber-100' : severity === 'opportunity' ? 'bg-green-100' : 'bg-blue-100'}`}>
                                <Icon className="w-4 h-4" />
                            </div>

                            {/* Details */}
                            <div className="flex-1 min-w-0" onClick={() => setExpanded(!expanded)}>
                                <div className="flex items-center gap-2 mb-1">
                                    {/* Action Type Badge */}
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 capitalize">
                                        {action.target?.type || 'Ad'}
                                    </span>

                                    {/* Confidence Indicator */}
                                    {confidence && (
                                        <span className={`text-xs ml-auto font-medium ${confidence.score >= 0.8 ? 'text-green-600' : 'text-amber-600'}`}>
                                            {Math.round(confidence.score * 100)}% Confidence
                                        </span>
                                    )}
                                </div>

                                {/* Summary Title */}
                                <h3 className="font-semibold text-slate-900 text-lg leading-tight mb-1 cursor-pointer hover:text-blue-600 transition-colors">
                                    {title}
                                </h3>

                                {/* Target Name Subtitle */}
                                {action.target?.type !== 'campaign' && action.target?.campaign_name && (
                                    <p className="text-sm text-slate-500 mb-2 truncate">
                                        in {action.target.campaign_name}
                                    </p>
                                )}

                                {/* 📊 Metrics Evidence Section - XAI Best Practice */}
                                {metrics_evidence && (
                                    <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mb-3">
                                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                                            <TrendingUp className="w-3 h-3" />
                                            Real Data Evidence
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 text-xs">
                                            {metrics_evidence.ctr && (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-400 text-[10px]">CTR</span>
                                                    <span className={`font-bold ${metrics_evidence.ctr.value < (metrics_evidence.ctr.benchmark || 0) ? 'text-red-600' : 'text-green-600'}`}>
                                                        {metrics_evidence.ctr.value.toFixed(2)}%
                                                    </span>
                                                    <span className="text-[9px] text-slate-400">vs {metrics_evidence.ctr.benchmark?.toFixed(2)}% avg</span>
                                                </div>
                                            )}
                                            {metrics_evidence.cpc && (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-400 text-[10px]">CPC</span>
                                                    <span className={`font-bold ${metrics_evidence.cpc.value > (metrics_evidence.cpc.benchmark || 0) ? 'text-red-600' : 'text-green-600'}`}>
                                                        {metrics_evidence.cpc.unit}{metrics_evidence.cpc.value.toFixed(2)}
                                                    </span>
                                                    <span className="text-[9px] text-slate-400">vs {metrics_evidence.cpc.unit}{metrics_evidence.cpc.benchmark?.toFixed(2)} avg</span>
                                                </div>
                                            )}
                                            {metrics_evidence.spend && (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-400 text-[10px]">Spend</span>
                                                    <span className="font-bold text-slate-700">
                                                        {metrics_evidence.spend.unit}{metrics_evidence.spend.value.toFixed(0)}
                                                    </span>
                                                    <span className="text-[9px] text-slate-400">{metrics_evidence.spend.percent_of_total?.toFixed(0)}% of total</span>
                                                </div>
                                            )}
                                        </div>
                                        {metrics_evidence.dimension_label && (
                                            <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500">
                                                📍 {metrics_evidence.dimension_label}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Impact & Metrics Row */}
                                <div className="flex flex-wrap items-center gap-4 mt-2">
                                    <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                                        <TrendingUp className="w-4 h-4 text-slate-400" />
                                        {impact_prediction?.expected_outcome || 'Performance Boost'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right: Chart + Impact */}
                        <div className="flex items-center gap-4">
                            {chart_data && <MiniChart data={chart_data} />}

                            {impact_prediction && (
                                <div className="text-right">
                                    <div className="text-sm font-semibold text-green-600">
                                        {impact_prediction.expected_outcome}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        {impact_prediction.time_to_impact_days} days
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Compact Warnings */}
                    {!expanded && safeguards?.warnings?.length > 0 && (
                        <div className="mt-2">
                            <SafeguardWarnings safeguards={safeguards} compact />
                        </div>
                    )}
                </div>

                {/* Expandable Section */}
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        className="px-4 pb-4 border-t border-gray-100"
                    >
                        <div className="pt-3 space-y-4">
                            {/* Description */}
                            <p className="text-sm text-gray-600">{description}</p>

                            {/* Full Warnings */}
                            <SafeguardWarnings safeguards={safeguards} />

                            {/* Budget Slider for ADJUST_BUDGET */}
                            {type === 'ADJUST_BUDGET' && (
                                <BudgetSlider
                                    params={params as import('@/types/actionCenter').BudgetParams}
                                    onChange={setAdjustedBudget}
                                    disabled={isBlocked || isExecuting}
                                />
                            )}

                            {/* Supporting Metrics */}
                            {Array.isArray(metrics_evidence?.supporting_metrics) && metrics_evidence.supporting_metrics.length > 0 && (
                                <div className="grid grid-cols-3 gap-2">
                                    {metrics_evidence.supporting_metrics.map((metric, i) => (
                                        <div key={i} className="p-2 bg-gray-50 rounded text-center">
                                            <div className="text-xs text-gray-500">{metric.name}</div>
                                            <div className="font-medium">
                                                {metric.current_value}{metric.unit}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}

                {/* Validaton Error Banner */}
                {validationError && (
                    <div className="px-4 pb-3 bg-red-50 border-t border-red-100 text-xs text-red-600 font-medium flex items-center gap-2">
                        <div className="p-1 bg-red-100 rounded-full">
                            <AlertTriangle className="w-3 h-3 text-red-600" /> {/* Reuse icon type or generic alert */}
                            ⚠️
                        </div>
                        {validationError}
                    </div>
                )}

                {/* Budget Source Warning */}
                {expanded && context?.budget_source === 'estimated_spend' && (
                    <div className="px-4 pb-2 text-[10px] text-amber-600 flex items-center gap-1">
                        <span>⚠️ Budget estimated from spend data — actual budget may differ.</span>
                    </div>
                )}

                {/* Footer Actions */}
                <div className="flex items-center justify-between px-4 py-2 bg-gray-50 rounded-b-lg border-t border-gray-100">
                    <button
                        onClick={() => setExpanded(!expanded)}
                        className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
                    >
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        {expanded ? 'Less' : 'More'}
                    </button>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => onDismiss(id)}
                            className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded"
                        >
                            Dismiss
                        </button>

                        <button
                            onClick={handleExecuteClick}
                            disabled={isBlocked || isExecuting}
                            className={`px-4 py-1.5 text-sm font-medium rounded transition-colors ${isBlocked
                                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                        >
                            {isExecuting ? 'Executing...' : isBlocked ? 'Blocked' : 'Execute'}
                        </button>
                    </div>
                </div>
            </motion.div>

            {/* Confirmation Modal */}
            <ConfirmationModal
                isOpen={showConfirmModal}
                action={action}
                adjustedBudget={adjustedBudget}
                onConfirm={executeAction}
                onCancel={() => setShowConfirmModal(false)}
                isExecuting={isExecuting}
            />
        </>
    );
};
