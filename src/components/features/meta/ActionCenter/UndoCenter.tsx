// src/components/features/meta/ActionCenter/UndoCenter.tsx
// Sidebar with 24h revertible actions history

import React, { useState, useEffect } from 'react';
import { ActionSnapshot } from '@/types';
import { getRevertibleSnapshots, revertSnapshot } from '@/services/api/actionCenterService';
import { X, RotateCcw, Clock, AlertTriangle, Loader2, History } from 'lucide-react';

interface UndoCenterProps {
    isOpen: boolean;
    adAccountId: string;
    onClose: () => void;
    onRevert?: () => void;
}

export function UndoCenter({ isOpen, adAccountId, onClose, onRevert }: UndoCenterProps) {
    const [snapshots, setSnapshots] = useState<ActionSnapshot[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [revertingId, setRevertingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Fetch snapshots when opened
    useEffect(() => {
        if (isOpen && adAccountId) {
            fetchSnapshots();
        }
    }, [isOpen, adAccountId]);

    const fetchSnapshots = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await getRevertibleSnapshots(adAccountId);
            setSnapshots(data);
        } catch (e: any) {
            setError(e.message || 'Failed to load history');
        } finally {
            setIsLoading(false);
        }
    };

    const handleRevert = async (snapshotId: string) => {
        setRevertingId(snapshotId);
        try {
            await revertSnapshot(snapshotId);
            // Remove from list
            setSnapshots(prev => prev.filter(s => s.id !== snapshotId));
            onRevert?.();
        } catch (e: any) {
            setError(e.message || 'Failed to revert');
        } finally {
            setRevertingId(null);
        }
    };

    // Format time remaining
    const formatTimeRemaining = (expiresAt: number) => {
        const remaining = expiresAt - Date.now();
        if (remaining <= 0) return 'Expired';

        const hours = Math.floor(remaining / (1000 * 60 * 60));
        const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 0) return `${hours}h ${minutes}m remaining`;
        return `${minutes}m remaining`;
    };

    // Format timestamp
    const formatTime = (timestamp: number) => {
        return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    // Group by date
    const groupedByDate = snapshots.reduce((acc, snapshot) => {
        const date = new Date(snapshot.timestamp).toLocaleDateString();
        if (!acc[date]) acc[date] = [];
        acc[date].push(snapshot);
        return acc;
    }, {} as Record<string, ActionSnapshot[]>);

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
                        <h2 className="font-bold text-slate-900">Undo Center</h2>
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
                    {isLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
                        </div>
                    ) : error ? (
                        <div className="flex items-center gap-2 p-4 bg-red-50 text-red-700 rounded-lg">
                            <AlertTriangle className="w-5 h-5" />
                            <span>{error}</span>
                        </div>
                    ) : snapshots.length === 0 ? (
                        <div className="text-center py-12">
                            <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-500 font-medium">No revertible actions</p>
                            <p className="text-slate-400 text-sm mt-1">Actions can be undone within 24 hours</p>
                        </div>
                    ) : (
                        Object.entries(groupedByDate).map(([date, items]) => (
                            <div key={date} className="mb-6">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{date}</h3>
                                <div className="space-y-2">
                                    {items.map(snapshot => {
                                        const isExpiringSoon = snapshot.expires_at - Date.now() < 3 * 60 * 60 * 1000; // < 3 hours
                                        const changeCount = snapshot.changes.length;

                                        return (
                                            <div
                                                key={snapshot.id}
                                                className="p-3 bg-slate-50 border border-slate-200 rounded-lg"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-medium text-slate-500">
                                                                {formatTime(snapshot.timestamp)}
                                                            </span>
                                                            <span className="text-sm font-semibold text-slate-900">
                                                                {changeCount} change{changeCount !== 1 ? 's' : ''}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs text-slate-500 mt-1">
                                                            {snapshot.changes.slice(0, 2).map((c, i) => (
                                                                <span key={i}>
                                                                    {c.action_type.replace('_', ' ')} "{c.target_name}"
                                                                    {i < Math.min(snapshot.changes.length - 1, 1) && ', '}
                                                                </span>
                                                            ))}
                                                            {changeCount > 2 && ` +${changeCount - 2} more`}
                                                        </div>
                                                        <div className={`flex items-center gap-1 text-xs mt-2 ${isExpiringSoon ? 'text-orange-600' : 'text-slate-400'}`}>
                                                            {isExpiringSoon && <AlertTriangle className="w-3 h-3" />}
                                                            <Clock className="w-3 h-3" />
                                                            <span>{formatTimeRemaining(snapshot.expires_at)}</span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleRevert(snapshot.id)}
                                                        disabled={revertingId === snapshot.id}
                                                        className={`
                                                            flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium
                                                            transition-colors
                                                            ${revertingId === snapshot.id
                                                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                                                            }
                                                        `}
                                                    >
                                                        {revertingId === snapshot.id ? (
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                        ) : (
                                                            <RotateCcw className="w-4 h-4" />
                                                        )}
                                                        Revert
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50">
                    <p className="text-xs text-slate-500 text-center">
                        Actions can be reverted within 24 hours of execution
                    </p>
                </div>
            </div>
        </div>
    );
}

export default UndoCenter;
