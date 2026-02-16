// src/components/features/meta/ActionCenter/ImpactSimulator.tsx
// Before/after comparison with optimization score bar

import React, { useMemo } from 'react';
import { ActionCenterAction } from '@/types';
import { TrendingDown, TrendingUp, Minus, BarChart3 } from 'lucide-react';

interface CurrentState {
    dailySpend: number;
    activeAds: number;
    avgCPA: number;
    optimizationScore: number;
}

interface ImpactSimulatorProps {
    currentState?: CurrentState;  // Made optional
    selectedActions: ActionCenterAction[];
}

export function ImpactSimulator({ currentState, selectedActions }: ImpactSimulatorProps) {
    // If no currentState, show loading message
    if (!currentState) {
        return (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-2 text-slate-500">
                    <BarChart3 className="w-5 h-5" />
                    <span className="text-sm font-medium">Loading campaign metrics...</span>
                </div>
            </div>
        );
    }

    // Calculate projected state
    const projectedState = useMemo(() => {
        let spend = currentState.dailySpend;
        let ads = currentState.activeAds;
        let scoreChange = 0;

        for (const action of selectedActions) {
            // Support both V3 (impact_prediction) and V2 (predicted_impact)
            const dailySavings = action.impact_prediction?.daily_savings_estimate ?? action.predicted_impact?.daily_savings ?? 0;
            const dailyCost = action.impact_prediction?.daily_cost_estimate ?? action.predicted_impact?.daily_cost ?? 0;
            const scoreImprovement = action.impact_prediction?.score_improvement_estimate ?? action.predicted_impact?.score_change ?? 0;

            switch (action.type) {
                case 'PAUSE_AD':
                    spend -= dailySavings;
                    ads -= 1;
                    break;
                case 'UNPAUSE_AD':
                    spend += dailyCost;
                    ads += 1;
                    break;
                case 'ADJUST_BUDGET':
                    const diff = (action.params.new_budget || 0) - (action.params.current_budget || 0);
                    spend += diff;
                    break;
            }
            scoreChange += scoreImprovement;
        }

        // Estimate CPA improvement based on pausing underperformers
        const cpaMultiplier = selectedActions.some(a => a.type === 'PAUSE_AD') ? 0.85 : 1;

        return {
            dailySpend: Math.max(0, spend),
            activeAds: Math.max(0, ads),
            avgCPA: currentState.avgCPA * cpaMultiplier,
            optimizationScore: Math.min(100, Math.max(0, currentState.optimizationScore + scoreChange))
        };
    }, [currentState, selectedActions]);

    // Format change with direction
    const formatChange = (current: number, projected: number, isCurrency = false) => {
        const diff = projected - current;
        const percentChange = current !== 0 ? ((diff / current) * 100).toFixed(0) : 0;
        const prefix = isCurrency ? '€' : '';
        const formattedDiff = isCurrency ? `${prefix}${Math.abs(diff).toFixed(0)}` : Math.abs(diff).toFixed(0);

        if (diff < 0) return { value: formattedDiff, percent: `${percentChange}%`, direction: 'down' as const };
        if (diff > 0) return { value: formattedDiff, percent: `+${percentChange}%`, direction: 'up' as const };
        return { value: '0', percent: '0%', direction: 'neutral' as const };
    };

    const spendChange = formatChange(currentState.dailySpend, projectedState.dailySpend, true);
    const scoreChange = formatChange(currentState.optimizationScore, projectedState.optimizationScore);

    // No selection = show empty state
    if (selectedActions.length === 0) {
        return (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-4">
                <div className="flex items-center gap-2 text-slate-500">
                    <BarChart3 className="w-5 h-5" />
                    <span className="text-sm font-medium">Select actions to see projected impact</span>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-gradient-to-r from-slate-50 to-blue-50 border border-slate-200 rounded-xl p-4 mb-4">
            <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900">Impact Simulator</h3>
                <span className="text-xs text-slate-500 bg-white px-2 py-0.5 rounded-full">
                    {selectedActions.length} action{selectedActions.length !== 1 ? 's' : ''} selected
                </span>
            </div>

            {/* Metrics comparison */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                {/* Daily Spend */}
                <div className="bg-white rounded-lg p-3 border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Daily Spend</div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold text-slate-900">€{projectedState.dailySpend.toFixed(0)}</span>
                        {spendChange.direction !== 'neutral' && (
                            <span className={`text-xs font-medium flex items-center ${spendChange.direction === 'down' ? 'text-green-600' : 'text-red-600'}`}>
                                {spendChange.direction === 'down' ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                                {spendChange.percent}
                            </span>
                        )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">was €{currentState.dailySpend.toFixed(0)}</div>
                </div>

                {/* Active Ads */}
                <div className="bg-white rounded-lg p-3 border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Active Ads</div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold text-slate-900">{projectedState.activeAds}</span>
                        {projectedState.activeAds !== currentState.activeAds && (
                            <span className="text-xs font-medium text-slate-500">
                                ({projectedState.activeAds - currentState.activeAds > 0 ? '+' : ''}{projectedState.activeAds - currentState.activeAds})
                            </span>
                        )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">was {currentState.activeAds}</div>
                </div>

                {/* Avg CPA */}
                <div className="bg-white rounded-lg p-3 border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Avg. CPA</div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold text-slate-900">€{projectedState.avgCPA.toFixed(0)}</span>
                        {projectedState.avgCPA < currentState.avgCPA && (
                            <span className="text-xs font-medium text-green-600 flex items-center">
                                <TrendingDown className="w-3 h-3" /> projected
                            </span>
                        )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">was €{currentState.avgCPA.toFixed(0)}</div>
                </div>

                {/* Score Change */}
                <div className="bg-white rounded-lg p-3 border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1">Score Impact</div>
                    <div className="flex items-baseline gap-2">
                        <span className={`text-lg font-bold ${scoreChange.direction === 'up' ? 'text-green-600' : scoreChange.direction === 'down' ? 'text-red-600' : 'text-slate-900'}`}>
                            {scoreChange.direction === 'up' ? '+' : scoreChange.direction === 'down' ? '-' : ''}{Math.abs(projectedState.optimizationScore - currentState.optimizationScore)}
                        </span>
                        <span className="text-xs text-slate-500">points</span>
                    </div>
                </div>
            </div>

            {/* Optimization Score Bar */}
            <div className="bg-white rounded-lg p-3 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-slate-500">Optimization Score</span>
                    <span className="text-xs font-medium text-slate-700">
                        {currentState.optimizationScore}% → {projectedState.optimizationScore}%
                    </span>
                </div>
                <div className="space-y-1.5">
                    {/* Before */}
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 w-12">Before</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-slate-400 rounded-full transition-all"
                                style={{ width: `${currentState.optimizationScore}%` }}
                            />
                        </div>
                        <span className="text-xs font-medium text-slate-500 w-10 text-right">{currentState.optimizationScore}%</span>
                    </div>
                    {/* After */}
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 w-12">After</span>
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-green-500 rounded-full transition-all"
                                style={{ width: `${projectedState.optimizationScore}%` }}
                            />
                        </div>
                        <span className="text-xs font-bold text-green-600 w-10 text-right">{projectedState.optimizationScore}%</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ImpactSimulator;
