import React, { useEffect, useState } from 'react';
import { X, ArrowRight, Loader2 } from 'lucide-react';
import { useBrandVersions } from '@/hooks/useBrandVersions';
import { BrandVersion, VersionComparison } from '@/services/storage/types';
// import { cn } from '@/utils/cn';
// import { format } from 'date-fns';

interface CompareVersionsViewProps {
    isOpen: boolean;
    onClose: () => void;
    versionA: BrandVersion | null; // e.g. Current
    versionB: BrandVersion | null; // e.g. Selected History
    workspaceId: string | null;
}

export const CompareVersionsView: React.FC<CompareVersionsViewProps> = ({
    isOpen,
    onClose,
    versionA,
    versionB,
    workspaceId
}) => {
    const { compareVersions } = useBrandVersions(workspaceId);
    // ...
    const [comparison, setComparison] = useState<VersionComparison | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen && versionA && versionB && workspaceId) {
            setLoading(true);
            compareVersions(versionA.id, versionB.id)
                .then(setComparison)
                .catch(console.error)
                .finally(() => setLoading(false));
        } else {
            setComparison(null);
        }
    }, [isOpen, versionA, versionB, workspaceId, compareVersions]);

    if (!isOpen || !versionA || !versionB) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-5xl h-[90vh] bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900">
                    <div>
                        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                            Compare Versions
                        </h3>
                        <p className="text-sm text-zinc-500">
                            Comparing <span className="font-medium text-zinc-900 dark:text-zinc-100">{versionA.name}</span> vs <span className="font-medium text-zinc-900 dark:text-zinc-100">{versionB.name}</span>
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-zinc-400 hover:text-zinc-500 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden flex flex-col">
                    {loading ? (
                        <div className="flex-1 flex flex-col items-center justify-center text-zinc-400">
                            <Loader2 size={32} className="animate-spin mb-3" />
                            <p>Analyzing differences...</p>
                        </div>
                    ) : comparison ? (
                        <div className="flex-1 flex flex-col">
                            {/* Summary Bar */}
                            <div className="px-6 py-3 bg-zinc-50 dark:bg-zinc-800/30 border-b border-zinc-100 dark:border-zinc-800 text-sm">
                                {comparison.changes.length === 0 ? (
                                    <span className="text-zinc-500 flex items-center gap-2">
                                        No visual changes detected in this snapshot.
                                    </span>
                                ) : (
                                    <span className="text-amber-600 dark:text-amber-400 flex items-center gap-2 font-medium">
                                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                                        {comparison.changes.length} changes detected
                                    </span>
                                )}
                            </div>

                            {/* Comparison Columns */}
                            <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
                                <div className="grid grid-cols-2 gap-8 mb-6">
                                    <div className="text-center pb-4 border-b border-zinc-100 dark:border-zinc-800">
                                        <div className="font-semibold text-lg">{versionA.name}</div>
                                        <div className="text-xs text-zinc-500">{new Date(versionA.created_at).toLocaleDateString()}</div>
                                    </div>
                                    <div className="text-center pb-4 border-b border-zinc-100 dark:border-zinc-800">
                                        <div className="font-semibold text-lg">{versionB.name}</div>
                                        <div className="text-xs text-zinc-500">{new Date(versionB.created_at).toLocaleDateString()}</div>
                                    </div>
                                </div>

                                {/* Logos Side-by-Side */}
                                <div className="grid grid-cols-2 gap-8 mb-10">
                                    <div className="space-y-4">
                                        <h5 className="text-sm font-medium text-zinc-500 uppercase tracking-wider">Logos</h5>
                                        {comparison.versionA.assets_detail.logos.primary ? (
                                            <div className="p-4 border rounded-lg bg-checkers aspect-video flex items-center justify-center">
                                                <img src={comparison.versionA.assets_detail.logos.primary} className="max-h-24 max-w-full object-contain" />
                                            </div>
                                        ) : <div className="text-sm text-zinc-400 italic p-4">No logo</div>}
                                    </div>
                                    <div className="space-y-4">
                                        <h5 className="text-sm font-medium text-zinc-500 uppercase tracking-wider">Logos</h5>
                                        {comparison.versionB.assets_detail.logos.primary ? (
                                            <div className="p-4 border rounded-lg bg-checkers aspect-video flex items-center justify-center">
                                                <img src={comparison.versionB.assets_detail.logos.primary} className="max-h-24 max-w-full object-contain" />
                                            </div>
                                        ) : <div className="text-sm text-zinc-400 italic p-4">No logo</div>}
                                    </div>
                                </div>

                                {/* Colors Side-by-Side */}
                                <div className="grid grid-cols-2 gap-8 mb-10">
                                    <div className="space-y-4">
                                        <h5 className="text-sm font-medium text-zinc-500 uppercase tracking-wider">Colors</h5>
                                        <div className="flex gap-4">
                                            {comparison.versionA.assets_detail.colors?.primary && (
                                                <div className="space-y-1">
                                                    <div className="w-16 h-16 rounded-lg shadow-sm border" style={{ background: comparison.versionA.assets_detail.colors.primary }} />
                                                    <div className="text-xs font-mono">{comparison.versionA.assets_detail.colors.primary}</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <h5 className="text-sm font-medium text-zinc-500 uppercase tracking-wider">Colors</h5>
                                        <div className="flex gap-4">
                                            {comparison.versionB.assets_detail.colors?.primary && (
                                                <div className="space-y-1">
                                                    <div className="w-16 h-16 rounded-lg shadow-sm border" style={{ background: comparison.versionB.assets_detail.colors.primary }} />
                                                    <div className="text-xs font-mono">{comparison.versionB.assets_detail.colors.primary}</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="text-center text-xs text-zinc-400 mt-8">
                                    Full file-diff comparison coming in future update.
                                </div>

                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center flex-1 text-zinc-500">
                            Failed to load comparison.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
