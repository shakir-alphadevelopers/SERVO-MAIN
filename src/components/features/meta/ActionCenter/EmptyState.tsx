// src/components/features/meta/ActionCenter/EmptyState.tsx
// Empty and error states for Action Center

import React from 'react';
import { Sparkles, AlertTriangle, RefreshCw, History } from 'lucide-react';

interface EmptyStateProps {
    type: 'no_actions' | 'all_dismissed' | 'error';
    onRefresh?: () => void;
    onViewHistory?: () => void;
    errorMessage?: string;
}

export function EmptyState({ type, onRefresh, onViewHistory, errorMessage }: EmptyStateProps) {
    if (type === 'error') {
        return (
            <div className="text-center py-12 px-6">
                <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
                    <AlertTriangle className="w-8 h-8 text-red-500" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">
                    Couldn't load recommendations
                </h3>
                <p className="text-slate-500 text-sm max-w-md mx-auto mb-4">
                    {errorMessage || 'Something went wrong. Please try again.'}
                </p>
                {onRefresh && (
                    <button
                        onClick={onRefresh}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-700 transition-colors"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Try Again
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="text-center py-12 px-6">
            <div className="w-16 h-16 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-green-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">
                {type === 'all_dismissed'
                    ? 'All caught up!'
                    : 'Your ads are performing well!'
                }
            </h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto mb-4">
                {type === 'all_dismissed'
                    ? 'You\'ve reviewed all recommendations. Check back later for new insights.'
                    : 'No optimization actions needed right now. We\'ll notify you when opportunities arise.'
                }
            </p>
            {onViewHistory && (
                <button
                    onClick={onViewHistory}
                    className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 text-slate-700 rounded-lg font-medium hover:bg-slate-50 transition-colors"
                >
                    <History className="w-4 h-4" />
                    View Action History
                </button>
            )}
        </div>
    );
}

export default EmptyState;
