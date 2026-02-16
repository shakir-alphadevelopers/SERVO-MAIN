import React, { useState } from 'react';
import { X, RotateCcw, AlertTriangle, Loader2 } from 'lucide-react';
import { BrandVersion } from '@/services/storage/types';

interface RestoreVersionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (version: BrandVersion) => Promise<void>;
    version: BrandVersion | null;
}

export const RestoreVersionModal: React.FC<RestoreVersionModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    version
}) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!isOpen || !version) return null;

    const handleConfirm = async () => {
        try {
            setIsSubmitting(true);
            await onConfirm(version);
            onClose();
        } catch {
            // Error handled by parent
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="p-6 text-center">
                    <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 mx-auto flex items-center justify-center mb-4">
                        <AlertTriangle size={24} />
                    </div>

                    <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
                        Restore this version?
                    </h3>

                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
                        You are about to restore <strong>{version.name}</strong> from {new Date(version.created_at).toLocaleString()}.
                        <br /><br />
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                            Warning: Current brand settings will be overwritten.
                        </span>
                        <br />
                        A backup of your current state will be created automatically before restoring.
                    </p>

                    <div className="flex items-center justify-center gap-3">
                        <button
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={isSubmitting}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    Restoring...
                                </>
                            ) : (
                                <>
                                    <RotateCcw size={16} />
                                    Yes, Restore Version
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
