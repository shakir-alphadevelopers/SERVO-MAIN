// src/components/features/meta/ActionCenter/Toast.tsx
// Phase 1: Success/error toast with Undo button

import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, X, RotateCcw as Undo } from 'lucide-react';

interface ToastProps {
    message: string;
    type: 'success' | 'error';
    snapshotId?: string;
    onUndo?: () => Promise<void>;
    onClose: () => void;
    duration?: number; // ms, default 30000 for success with undo
}

export function Toast({
    message,
    type,
    snapshotId,
    onUndo,
    onClose,
    duration = 30000
}: ToastProps) {
    const [isUndoing, setIsUndoing] = useState(false);
    const [timeLeft, setTimeLeft] = useState(Math.floor(duration / 1000));

    const showUndo = type === 'success' && snapshotId && onUndo;

    // Countdown timer
    useEffect(() => {
        if (!showUndo) {
            // For error toasts, auto-close after 5 seconds
            const timer = setTimeout(onClose, 5000);
            return () => clearTimeout(timer);
        }

        // Countdown for undo
        const interval = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    clearInterval(interval);
                    onClose();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [showUndo, onClose]);

    const handleUndo = async () => {
        if (!onUndo) return;

        setIsUndoing(true);
        try {
            await onUndo();
            onClose();
        } catch (error) {
            console.error('Undo failed:', error);
            setIsUndoing(false);
        }
    };

    return (
        <div
            className={`
                fixed bottom-6 right-6 z-50
                flex items-center gap-3 
                px-4 py-3 rounded-xl shadow-lg
                animate-in slide-in-from-bottom-5 duration-300
                ${type === 'success'
                    ? 'bg-green-50 border border-green-200'
                    : 'bg-red-50 border border-red-200'
                }
            `}
            role="alert"
        >
            {/* Icon */}
            {type === 'success' ? (
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
            ) : (
                <XCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            )}

            {/* Message */}
            <span className={`text-sm font-medium ${type === 'success' ? 'text-green-800' : 'text-red-800'}`}>
                {message}
            </span>

            {/* Undo button (success only) */}
            {showUndo && (
                <button
                    onClick={handleUndo}
                    disabled={isUndoing}
                    className={`
                        flex items-center gap-1.5 px-3 py-1.5 
                        text-sm font-semibold rounded-lg
                        transition-colors
                        ${isUndoing
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                        }
                    `}
                >
                    <Undo className="w-4 h-4" />
                    {isUndoing ? 'Undoing...' : `Undo (${timeLeft}s)`}
                </button>
            )}

            {/* Close button */}
            <button
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                aria-label="Close"
            >
                <X className="w-4 h-4" />
            </button>
        </div>
    );
}

export default Toast;
