// src/components/features/meta/ActionCenter/ActionHistory.tsx
// Permanent action history view with pagination

import React, { useState, useEffect, useCallback } from 'react';
import { ActionHistoryEntry } from '@/types';
import { getActionHistory } from '@/services/api/actionCenterService';
import { useAnalytics } from '@/hooks/useAnalytics';
import { X, RotateCcw, Clock, ChevronDown, Loader2, History } from 'lucide-react';

interface ActionHistoryProps {
    isOpen: boolean;
    adAccountId: string;
    onClose: () => void;
}

export function ActionHistory({ isOpen, adAccountId, onClose }: ActionHistoryProps) {
    const [entries, setEntries] = useState<ActionHistoryEntry[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const { track, events } = useAnalytics(adAccountId);

    const fetchHistory = useCallback(async (cursor?: string) => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await getActionHistory(adAccountId, { limit: 20, startAfter: cursor });
            if (cursor) {
                setEntries(prev => [...prev, ...result.entries]);
            } else {
                setEntries(result.entries);
            }
            setHasMore(result.hasMore);
            setNextCursor(result.nextCursor || null);
        } catch (e: any) {
            setError(e.message || 'Failed to load history');
        } finally {
            setIsLoading(false);
        }
    }, [adAccountId]);

    useEffect(() => {
        if (isOpen && adAccountId) {
            track(events.HISTORY_OPENED);
            fetchHistory();
        }
    }, [isOpen, adAccountId, track, events.HISTORY_OPENED, fetchHistory]);

    const handleLoadMore = () => {
        if (nextCursor && !isLoading) {
            fetchHistory(nextCursor);
        }
    };

    // Group entries by date
    const groupedByDate = entries.reduce((acc, entry) => {
        const date = new Date(entry.timestamp).toLocaleDateString();
        if (!acc[date]) acc[date] = [];
        acc[date].push(entry);
        return acc;
    }, {} as Record<string, ActionHistoryEntry[]>);

    // Format time
    const formatTime = (timestamp: number) => {
        return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    // Get action summary
    const getActionSummary = (entry: ActionHistoryEntry) => {
        const types = entry.actions.map(a => a.type);
        const pauseCount = types.filter(t => t === 'PAUSE_AD').length;
        const unpauseCount = types.filter(t => t === 'UNPAUSE_AD').length;
        const budgetCount = types.filter(t => t === 'ADJUST_BUDGET').length;

        const parts = [];
        if (pauseCount) parts.push(`Paused ${pauseCount} ad${pauseCount > 1 ? 's' : ''}`);
        if (unpauseCount) parts.push(`Reactivated ${unpauseCount} ad${unpauseCount > 1 ? 's' : ''}`);
        if (budgetCount) parts.push(`Budget adjusted for ${budgetCount}`);

        return parts.join(', ') || `${entry.actions.length} changes`;
    };

    // Get feedback emoji
    const getFeedbackEmoji = (rating?: string) => {
        switch (rating) {
            case 'positive': return '😃';
            case 'neutral': return '😐';
            case 'negative': return '😞';
            default: return null;
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/30 animate-in fade-in duration-200"
                onClick={onClose}
            />

            {/* Sidebar */}
            <div className="relative w-full max-w-md bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                        <History className="w-5 h-5 text-slate-600" />
                        <h2 className="font-bold text-slate-900">Action History</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-slate-600 transition-colors rounded-lg hover:bg-slate-100"
                        aria-label="Close"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4">
                    {isLoading && entries.length === 0 ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                        </div>
                    ) : error ? (
                        <div className="text-center py-8">
                            <p className="text-red-600 mb-2">{error}</p>
                            <button
                                onClick={() => fetchHistory()}
                                className="text-sm text-blue-600 hover:underline"
                            >
                                Try again
                            </button>
                        </div>
                    ) : entries.length === 0 ? (
                        <div className="text-center py-12">
                            <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-500 font-medium">No history yet</p>
                            <p className="text-slate-400 text-sm mt-1">Applied actions will appear here</p>
                        </div>
                    ) : (
                        Object.entries(groupedByDate).map(([date, items]) => (
                            <div key={date} className="mb-6">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                    {date === new Date().toLocaleDateString() ? 'Today' :
                                        date === new Date(Date.now() - 86400000).toLocaleDateString() ? 'Yesterday' : date}
                                </h3>
                                <div className="space-y-2">
                                    {items.map(entry => (
                                        <div
                                            key={entry.id}
                                            className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-medium text-slate-500">
                                                            {formatTime(entry.timestamp)}
                                                        </span>
                                                        <span className="text-sm font-semibold text-slate-900">
                                                            {getActionSummary(entry)}
                                                        </span>
                                                    </div>

                                                    {/* Campaign info */}
                                                    {entry.actions[0]?.target_name && (
                                                        <p className="text-xs text-slate-500 mt-1">
                                                            {entry.actions[0].target_name}
                                                            {entry.actions.length > 1 && ` +${entry.actions.length - 1} more`}
                                                        </p>
                                                    )}

                                                    {/* Reverted badge */}
                                                    {entry.was_reverted && (
                                                        <div className="flex items-center gap-1 text-xs text-orange-600 mt-2">
                                                            <RotateCcw className="w-3 h-3" />
                                                            <span>Reverted</span>
                                                        </div>
                                                    )}

                                                    {/* Feedback */}
                                                    {entry.user_feedback?.rating && (
                                                        <div className="flex items-center gap-1 text-xs text-slate-500 mt-2">
                                                            <span>Your feedback:</span>
                                                            <span>{getFeedbackEmoji(entry.user_feedback.rating)}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))
                    )}

                    {/* Load more */}
                    {hasMore && (
                        <button
                            onClick={handleLoadMore}
                            disabled={isLoading}
                            className="w-full py-2 text-sm text-slate-600 hover:text-slate-900 flex items-center justify-center gap-1"
                        >
                            {isLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <>
                                    <ChevronDown className="w-4 h-4" />
                                    Load More
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

export default ActionHistory;
