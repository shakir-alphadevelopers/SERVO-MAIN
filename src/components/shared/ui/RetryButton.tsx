// src/components/shared/ui/RetryButton.tsx
// Retry button with countdown and visual feedback

import React, { useState, useEffect } from "react";
import { RefreshCw, AlertTriangle } from "lucide-react";

interface RetryButtonProps {
    onRetry: () => void | Promise<void>;
    errorMessage?: string;
    language?: "LV" | "ENG";
    cooldownSeconds?: number;
    className?: string;
}

/**
 * Retry button with auto-cooldown and loading state
 * Shows error context and provides clear retry action
 */
export const RetryButton: React.FC<RetryButtonProps> = ({
    onRetry,
    errorMessage,
    language = "ENG",
    cooldownSeconds = 0,
    className = "",
}) => {
    const [isRetrying, setIsRetrying] = useState(false);
    const [countdown, setCountdown] = useState(cooldownSeconds);
    const isLV = language === "LV";

    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [countdown]);

    const handleRetry = async () => {
        if (isRetrying || countdown > 0) return;

        setIsRetrying(true);
        try {
            await onRetry();
        } finally {
            setIsRetrying(false);
        }
    };

    return (
        <div className={`flex flex-col items-center gap-4 ${className}`}>
            {/* Error Icon */}
            <div className="w-16 h-16 bg-rose-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-rose-500" />
            </div>

            {/* Error Message */}
            {errorMessage && (
                <p className="text-slate-600 text-center max-w-md font-medium">
                    {errorMessage}
                </p>
            )}

            {/* Retry Button */}
            <button
                onClick={handleRetry}
                disabled={isRetrying || countdown > 0}
                className={`
          flex items-center gap-2 px-6 py-3 rounded-xl font-bold
          transition-all duration-200
          ${isRetrying || countdown > 0
                        ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                        : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:shadow-lg hover:shadow-indigo-500/30 hover:-translate-y-0.5"
                    }
        `}
            >
                <RefreshCw
                    className={`w-5 h-5 ${isRetrying ? "animate-spin" : ""}`}
                />
                {isRetrying
                    ? (isLV ? "Mēģina vēlreiz..." : "Retrying...")
                    : countdown > 0
                        ? `${isLV ? "Mēģināt vēlreiz" : "Retry"} (${countdown}s)`
                        : (isLV ? "Mēģināt vēlreiz" : "Try Again")
                }
            </button>

            {/* Help Text */}
            <p className="text-xs text-slate-400">
                {isLV
                    ? "Ja problēma turpinās, lūdzu sazinieties ar atbalstu"
                    : "If the problem persists, please contact support"
                }
            </p>
        </div>
    );
};

/**
 * Error state wrapper with retry functionality
 */
export const ErrorStateWithRetry: React.FC<{
    title?: string;
    message?: string;
    onRetry: () => void | Promise<void>;
    language?: "LV" | "ENG";
}> = ({
    title,
    message,
    onRetry,
    language = "ENG",
}) => {
        const isLV = language === "LV";

        return (
            <div className="min-h-[400px] flex flex-col items-center justify-center p-8">
                <RetryButton
                    onRetry={onRetry}
                    errorMessage={message}
                    language={language}
                />
            </div>
        );
    };

export default RetryButton;
