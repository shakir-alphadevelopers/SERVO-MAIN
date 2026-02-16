import React from 'react';
import { BrandVersion } from '@/services/storage/types';
import { cn } from '@/utils/cn';
import { History, ArrowRightLeft, Eye, RotateCcw, Trash2, CheckCircle2 } from 'lucide-react';

interface VersionTimelineItemProps {
    version: BrandVersion;
    onView: (version: BrandVersion) => void;
    onCompare: (version: BrandVersion) => void;
    onRestore: (version: BrandVersion) => void;
    onDelete: (version: BrandVersion) => void;
    isRestoring: boolean;
}

export const VersionTimelineItem: React.FC<VersionTimelineItemProps> = ({
    version,
    onView,
    onCompare,
    onRestore,
    onDelete,
    isRestoring
}) => {
    return (
        <div className={cn(
            "group relative flex items-start gap-4 p-4 rounded-xl border transition-all duration-200",
            version.is_current
                ? "bg-blue-50/50 border-blue-200 dark:bg-blue-900/10 dark:border-blue-800"
                : "bg-white border-zinc-200 hover:border-zinc-300 dark:bg-zinc-900 dark:border-zinc-800"
        )}>
            {/* Icon / Status */}
            <div className="shrink-0 mt-1">
                {version.is_current ? (
                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center dark:bg-blue-900/30 dark:text-blue-400">
                        <CheckCircle2 size={16} />
                    </div>
                ) : (
                    <div className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-500 flex items-center justify-center dark:bg-zinc-800 dark:text-zinc-400 group-hover:bg-zinc-200 group-hover:text-zinc-700 transition-colors">
                        <History size={16} />
                    </div>
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h4 className="font-medium text-zinc-900 dark:text-zinc-100 truncate pb-0.5">
                            {version.name}
                        </h4>
                        <div className="flex items-center gap-2 text-xs text-zinc-500">
                            <span>{new Date(version.created_at).toLocaleString()}</span>
                            <span>•</span>
                            <span>v{version.version_number}</span>
                        </div>
                    </div>
                    {version.is_current && (
                        <span className="shrink-0 px-2 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-medium dark:bg-blue-900/30 dark:text-blue-300">
                            Current
                        </span>
                    )}
                </div>

                {version.description && (
                    <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                        {version.description}
                    </p>
                )}

                {/* Asset Summary */}
                <div className="mt-3 flex items-center gap-3 text-xs text-zinc-500">
                    <span title="Logos">{version.assets.logos_count} Logos</span>
                    <span title="Colors">{version.assets.colors_count} Colors</span>
                    <span title="Fonts">{version.assets.fonts_count} Fonts</span>
                    <span title="Guidelines">{version.assets.guidelines_count} Docs</span>
                </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity self-center sm:self-start">
                <button
                    onClick={() => onView(version)}
                    className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    title="View Details"
                >
                    <Eye size={16} />
                </button>
                <button
                    onClick={() => onCompare(version)}
                    className="p-2 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    title="Compare with Current"
                >
                    <ArrowRightLeft size={16} />
                </button>

                {!version.is_current && (
                    <>
                        <button
                            onClick={() => onRestore(version)}
                            disabled={isRestoring}
                            className="p-2 rounded-lg text-zinc-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:text-blue-400 dark:hover:bg-blue-900/20 transition-colors disabled:opacity-50"
                            title="Restore this version"
                        >
                            <RotateCcw size={16} />
                        </button>
                        <button
                            onClick={() => onDelete(version)}
                            className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-900/20 transition-colors"
                            title="Delete snapshot"
                        >
                            <Trash2 size={16} />
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};
