import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface DeleteConfirmModalProps {
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
}

export function DeleteConfirmModal({
    title,
    message,
    onConfirm,
    onCancel
}: DeleteConfirmModalProps) {
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [onCancel]);

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={onCancel}
        >
            <div
                className="bg-white rounded-2xl p-8 max-w-sm w-full mx-auto shadow-2xl relative border border-slate-100"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    onClick={onCancel}
                    className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-2 hover:bg-slate-50 rounded-full"
                >
                    <X className="w-5 h-5" />
                </button>

                <h3 className="text-xl font-black text-slate-900 mb-2">
                    {title}
                </h3>

                <p className="text-slate-500 text-sm font-medium leading-relaxed mb-8">
                    {message}
                </p>

                <div className="flex gap-3 justify-end">
                    <button
                        onClick={onCancel}
                        className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-widest transition-all"
                    >
                        Cancel
                    </button>

                    <button
                        onClick={() => {
                            onConfirm();
                            onCancel();
                        }}
                        className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-rose-200"
                    >
                        Delete
                    </button>
                </div>
            </div>
        </div>
    );
}
