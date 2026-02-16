import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle, RotateCcw, X, Loader2 } from 'lucide-react';
import { FeedbackWidget } from './FeedbackWidget';
import { submitFeedback } from '@/services/api/actionCenterService';

interface UndoToastProps {
    isVisible: boolean;
    message: string;
    snapshotId: string;
    duration: number;  // ms remaining
    actionIds: string[];
    adAccountId: string;
    onUndo: () => Promise<void>;
    onDismiss: () => void;
}

export function UndoToast({
    isVisible,
    message,
    snapshotId,
    duration,
    actionIds,
    adAccountId,
    onUndo,
    onDismiss
}: UndoToastProps) {
    const [timeLeft, setTimeLeft] = useState(Math.ceil(duration / 1000));
    const [progress, setProgress] = useState(100);
    const [isUndoing, setIsUndoing] = useState(false);
    const totalDuration = 30; // seconds

    // Update countdown every second
    useEffect(() => {
        if (!isVisible || timeLeft <= 0) return;

        const interval = setInterval(() => {
            setTimeLeft(prev => {
                const next = prev - 1;
                if (next <= 0) {
                    clearInterval(interval);
                    onDismiss();
                    return 0;
                }
                return next;
            });
            setProgress(prev => Math.max(0, prev - (100 / totalDuration)));
        }, 1000);

        return () => clearInterval(interval);
    }, [isVisible, timeLeft, onDismiss]);

    // Reset state when duration changes (new toast)
    useEffect(() => {
        setTimeLeft(Math.ceil(duration / 1000));
        setProgress((duration / (totalDuration * 1000)) * 100);
    }, [duration, snapshotId]);

    const handleUndo = useCallback(async () => {
        setIsUndoing(true);
        try {
            await onUndo();
        } finally {
            setIsUndoing(false);
        }
    }, [onUndo]);

    const handleFeedbackSubmit = async (rating: 'negative' | 'neutral' | 'positive') => {
        await submitFeedback({
            snapshot_id: snapshotId,
            action_ids: actionIds,
            rating,
            ad_account_id: adAccountId
        });
    };

    if (!isVisible) return null;

    return (
        <div
            className="fixed bottom-6 right-6 z-50 min-w-[320px] max-w-md animate-in slide-in-from-bottom-4 duration-300"
            role="alert"
            aria-live="polite"
        >
            <div className="relative bg-slate-800 text-white rounded-xl shadow-2xl overflow-hidden">
                {/* Main content */}
                <div className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                        <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
                        <span className="flex-1 text-sm font-medium">
                            {message}
                        </span>

                        {/* Close button */}
                        <button
                            onClick={onDismiss}
                            className="p-1 text-slate-400 hover:text-white transition-colors rounded"
                            aria-label="Dismiss"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Feedback Widget */}
                    <div className="bg-slate-700/50 rounded-lg p-2 mb-3">
                        <FeedbackWidget
                            snapshotId={snapshotId}
                            actionIds={actionIds}
                            onSubmit={handleFeedbackSubmit}
                        />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                        {/* Undo button */}
                        <button
                            onClick={handleUndo}
                            disabled={isUndoing}
                            className={`
                                flex items-center gap-1.5 px-3 py-1.5 
                                text-sm font-semibold rounded-lg
                                transition-colors
                                ${isUndoing
                                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                    : 'bg-white text-slate-800 hover:bg-slate-100'
                                }
                            `}
                            aria-label="Undo changes"
                        >
                            {isUndoing ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <RotateCcw className="w-4 h-4" />
                            )}
                            {isUndoing ? 'Undoing...' : 'Undo'}
                        </button>

                        {/* Countdown timer */}
                        <span className="text-sm font-mono text-slate-400">
                            0:{timeLeft.toString().padStart(2, '0')}
                        </span>
                    </div>
                </div>

                {/* Progress bar */}
                <div className="h-1 bg-slate-700">
                    <div
                        className="h-full bg-blue-500 transition-all duration-1000 ease-linear"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>
        </div>
    );
}

export default UndoToast;

