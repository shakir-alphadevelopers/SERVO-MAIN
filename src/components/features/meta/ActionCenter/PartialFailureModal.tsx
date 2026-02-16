// src/components/features/meta/ActionCenter/PartialFailureModal.tsx
// Handle mixed success/failure results

import React from 'react';
import { ActionCenterAction } from '@/types';
import { AlertTriangle, CheckCircle, XCircle, X, RotateCcw, Check } from 'lucide-react';

interface PartialFailureModalProps {
    isOpen: boolean;
    successfulActions: ActionCenterAction[];
    failedActions: { action: ActionCenterAction; error: { code: number; message: string } }[];
    snapshotId: string;
    onKeepSuccessful: () => void;
    onRevertAll: () => void;
    onClose: () => void;
}

export function PartialFailureModal({
    isOpen,
    successfulActions,
    failedActions,
    snapshotId,
    onKeepSuccessful,
    onRevertAll,
    onClose
}: PartialFailureModalProps) {
    if (!isOpen) return null;

    const totalActions = successfulActions.length + failedActions.length;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 animate-in fade-in duration-200"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-start justify-between p-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-100 rounded-full">
                            <AlertTriangle className="w-5 h-5 text-orange-600" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Partial Success</h2>
                            <p className="text-sm text-slate-500">
                                {successfulActions.length} of {totalActions} changes applied successfully
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 text-slate-400 hover:text-slate-600 transition-colors rounded"
                        aria-label="Close"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-4 max-h-[60vh] overflow-y-auto">
                    {/* Successful Actions */}
                    {successfulActions.length > 0 && (
                        <div className="mb-4">
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-green-700 mb-2">
                                <CheckCircle className="w-4 h-4" />
                                Successful ({successfulActions.length})
                            </h3>
                            <div className="space-y-1.5">
                                {successfulActions.map(action => (
                                    <div
                                        key={action.id}
                                        className="flex items-center gap-2 p-2 bg-green-50 rounded-lg text-sm"
                                    >
                                        <Check className="w-4 h-4 text-green-500" />
                                        <span className="text-slate-700">
                                            {action.type.replace('_', ' ')} "{action.target?.name || action.context?.ad_name || action.context?.adset_name || action.context?.campaign_name}"
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Failed Actions */}
                    {failedActions.length > 0 && (
                        <div>
                            <h3 className="flex items-center gap-2 text-sm font-semibold text-red-700 mb-2">
                                <XCircle className="w-4 h-4" />
                                Failed ({failedActions.length})
                            </h3>
                            <div className="space-y-2">
                                {failedActions.map(({ action, error }) => (
                                    <div
                                        key={action.id}
                                        className="p-2 bg-red-50 rounded-lg"
                                    >
                                        <div className="flex items-center gap-2 text-sm">
                                            <X className="w-4 h-4 text-red-500" />
                                            <span className="text-slate-700 font-medium">
                                                {action.type.replace('_', ' ')} "{action.target?.name || action.context?.ad_name || action.context?.adset_name || action.context?.campaign_name}"
                                            </span>
                                        </div>
                                        <p className="text-xs text-red-600 mt-1 ml-6">
                                            {error.message}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl">
                    <p className="text-sm text-slate-600 mb-4">
                        What would you like to do?
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={onRevertAll}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 text-slate-700 rounded-xl font-semibold hover:bg-slate-100 transition-colors"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Revert All
                        </button>
                        <button
                            onClick={onKeepSuccessful}
                            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors"
                        >
                            <Check className="w-4 h-4" />
                            Keep Successful
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default PartialFailureModal;
