import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorDisplayProps {
    title?: string;
    message: string;
    onRetry?: () => void;
}

export default function ErrorDisplay({ title = 'Something went wrong', message, onRetry }: ErrorDisplayProps) {
    return (
        <div className="flex flex-col items-center justify-center p-8 text-center bg-red-50 rounded-lg border border-red-100">
            <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
            <h3 className="text-lg font-semibold text-red-900">{title}</h3>
            <p className="text-red-700 mt-1 max-w-md">{message}</p>
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="mt-4 flex items-center gap-2 px-4 py-2 bg-white text-red-700 border border-red-200 rounded-md hover:bg-red-50 font-medium text-sm transition-colors"
                >
                    <RefreshCw className="w-4 h-4" />
                    Try Again
                </button>
            )}
        </div>
    );
}
