import React, { useEffect, useState } from 'react';
import { X, Calendar, Activity, Loader2 } from 'lucide-react';
import { BrandVersion, BrandVersionDetails } from '@/services/storage/types';
// import { format } from 'date-fns';
import { useBrandVersions } from '@/hooks/useBrandVersions';

interface VersionDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    version: BrandVersion | null;
    workspaceId: string | null;
}

export const VersionDetailsModal: React.FC<VersionDetailsModalProps> = ({
    isOpen,
    onClose,
    version,
    workspaceId
}) => {
    const { getVersionDetails } = useBrandVersions(workspaceId);
    const [details, setDetails] = useState<BrandVersionDetails | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen && version && workspaceId) {
            setLoading(true);
            getVersionDetails(version.id)
                .then(setDetails)
                .catch(console.error)
                .finally(() => setLoading(false));
        } else {
            setDetails(null);
        }
    }, [isOpen, version, workspaceId, getVersionDetails]);

    if (!isOpen || !version) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
                    <div>
                        <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                            {version.name}
                            {version.is_current && (
                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-medium dark:bg-blue-900/30 dark:text-blue-300">
                                    Current
                                </span>
                            )}
                        </h3>
                        <p className="text-xs text-zinc-500 flex items-center gap-2 mt-1">
                            <Calendar size={12} />
                            {new Date(version.created_at).toLocaleString()}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 text-zinc-400 hover:text-zinc-500 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-zinc-400">
                            <Loader2 size={32} className="animate-spin mb-3" />
                            <p>Loading version details...</p>
                        </div>
                    ) : details ? (
                        <div className="space-y-8">
                            {version.description && (
                                <div className="p-4 bg-zinc-50 dark:bg-zinc-800/50 rounded-lg border border-zinc-100 dark:border-zinc-800">
                                    <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-1">Description</h4>
                                    <p className="text-sm text-zinc-600 dark:text-zinc-400">{version.description}</p>
                                </div>
                            )}

                            {/* Logos */}
                            <section>
                                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-3 flex items-center gap-2">
                                    <span className="w-6 h-6 rounded bg-purple-100 text-purple-600 flex items-center justify-center text-xs dark:bg-purple-900/30 dark:text-purple-400">L</span>
                                    Logos ({version.assets.logos_count})
                                </h4>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                    {details.assets_detail.logos.primary && (
                                        <div className="aspect-square rounded-lg border border-zinc-200 dark:border-zinc-800 p-2 flex items-center justify-center bg-gray-50/50 dark:bg-zinc-950/50">
                                            <img src={details.assets_detail.logos.primary} alt="Primary Logo" className="max-w-full max-h-full object-contain" />
                                        </div>
                                    )}
                                    {details.assets_detail.logos.secondary && (
                                        <div className="aspect-square rounded-lg border border-zinc-200 dark:border-zinc-800 p-2 flex items-center justify-center bg-gray-50/50 dark:bg-zinc-950/50">
                                            <img src={details.assets_detail.logos.secondary} alt="Secondary Logo" className="max-w-full max-h-full object-contain" />
                                        </div>
                                    )}
                                    {/* Placeholder for others if count > visible */}
                                    {version.assets.logos_count > 2 && (
                                        <div className="col-span-2 flex items-center justify-center text-xs text-zinc-400 italic">
                                            + {version.assets.logos_count - 2} more logos
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Colors */}
                            <section>
                                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-3 flex items-center gap-2">
                                    <span className="w-6 h-6 rounded bg-pink-100 text-pink-600 flex items-center justify-center text-xs dark:bg-pink-900/30 dark:text-pink-400">C</span>
                                    Colors
                                </h4>
                                <div className="flex flex-wrap gap-4">
                                    {details.assets_detail.colors?.primary && (
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg shadow-sm border border-black/5" style={{ backgroundColor: details.assets_detail.colors.primary }} />
                                            <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">{details.assets_detail.colors.primary}</span>
                                        </div>
                                    )}
                                    {details.assets_detail.colors?.secondary && (
                                        <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg shadow-sm border border-black/5" style={{ backgroundColor: details.assets_detail.colors.secondary }} />
                                            <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">{details.assets_detail.colors.secondary}</span>
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Fonts */}
                            <section>
                                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-3 flex items-center gap-2">
                                    <span className="w-6 h-6 rounded bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs dark:bg-indigo-900/30 dark:text-indigo-400">F</span>
                                    Fonts
                                </h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/20">
                                        <div className="text-xs text-zinc-500 mb-1">Heading</div>
                                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                            {details.assets_detail.fonts?.primary?.name || 'Default'}
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/20">
                                        <div className="text-xs text-zinc-500 mb-1">Body</div>
                                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                            {details.assets_detail.fonts?.secondary?.name || 'Default'}
                                        </div>
                                    </div>
                                </div>
                            </section>
                        </div>
                    ) : (
                        <div className="text-center py-12 text-zinc-500">
                            Failed to load details.
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 flex justify-end shrink-0">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};
