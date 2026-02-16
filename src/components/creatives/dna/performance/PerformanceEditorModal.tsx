import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { PerformanceForm } from './PerformanceForm';

interface PerformanceEditorModalProps {
    creativeId: string;
    currentPerformance: {
        impressions: number;
        clicks: number;
        conversions: number;
    };
    onClose: () => void;
    onSave: () => void;
}

export function PerformanceEditorModal({
    creativeId,
    currentPerformance,
    onClose,
    onSave
}: PerformanceEditorModalProps) {
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 scale-100"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/50">
                    <div>
                        <h2 className="text-xl font-black text-slate-900">Edit Performance Metrics</h2>
                        <p className="text-sm text-slate-500 mt-1 font-medium">
                            Update impressions, clicks, and conversions manually
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Form */}
                <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                    <PerformanceForm
                        creativeId={creativeId}
                        currentPerformance={currentPerformance}
                        onCancel={onClose}
                        onSave={onSave}
                    />
                </div>
            </div>
        </div>
    );
}
