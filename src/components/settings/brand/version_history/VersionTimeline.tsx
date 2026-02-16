import React from 'react';
import { BrandVersion } from '@/services/storage/types';
import { VersionTimelineItem } from './VersionTimelineItem';
import { Loader2, History } from 'lucide-react';

interface VersionTimelineProps {
    versions: BrandVersion[];
    loading: boolean;
    onView: (version: BrandVersion) => void;
    onCompare: (version: BrandVersion) => void;
    onRestore: (version: BrandVersion) => void;
    onDelete: (version: BrandVersion) => void;
    isRestoring: boolean;
}

export const VersionTimeline: React.FC<VersionTimelineProps> = ({
    versions,
    loading,
    onView,
    onCompare,
    onRestore,
    onDelete,
    isRestoring
}) => {
    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-12 text-zinc-400">
                <Loader2 size={32} className="animate-spin mb-3" />
                <p>Loading version history...</p>
            </div>
        );
    }

    if (versions.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl bg-gray-50/50 dark:bg-zinc-900/50">
                <div className="w-12 h-12 rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500 mx-auto flex items-center justify-center mb-3">
                    <History size={24} />
                </div>
                <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-1">
                    No versions saved yet
                </h3>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                    Create a snapshot of your current brand settings to get started. You can rollback to previous versions anytime.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {versions.map((version) => (
                <VersionTimelineItem
                    key={version.id}
                    version={version}
                    onView={onView}
                    onCompare={onCompare}
                    onRestore={onRestore}
                    onDelete={onDelete}
                    isRestoring={isRestoring}
                />
            ))}
        </div>
    );
};
