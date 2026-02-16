import React, { useState } from 'react';
import { useBrandVersions } from '@/hooks/useBrandVersions';
import { Plus, History } from 'lucide-react';
import { VersionTimeline } from './VersionTimeline';
import { CreateVersionModal } from './CreateVersionModal';
import { RestoreVersionModal } from './RestoreVersionModal';
import { VersionDetailsModal } from './VersionDetailsModal';
import { CompareVersionsView } from './CompareVersionsView';
import { BrandVersion } from '@/services/storage/types';

interface VersionHistoryTabProps {
    workspaceId: string | null;
}

export const VersionHistoryTab: React.FC<VersionHistoryTabProps> = ({ workspaceId }) => {
    const {
        versions,
        loading,
        createVersion,
        restoreVersion,
        deleteVersion,
        restoring
    } = useBrandVersions(workspaceId);

    // Modal States
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [restoreTarget, setRestoreTarget] = useState<BrandVersion | null>(null);
    const [viewTarget, setViewTarget] = useState<BrandVersion | null>(null);
    const [compareTarget, setCompareTarget] = useState<BrandVersion | null>(null);

    const currentVersion = versions.find(v => v.is_current) || null;

    // Handlers
    const handleCompare = (version: BrandVersion) => {
        // Compare selected version against CURRENT
        // If selected IS current, maybe show toast "Already current"? 
        // For now open compare view, let it handle showing "Same"
        setCompareTarget(version);
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            {/* Header / Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                        <History size={20} className="text-zinc-500" />
                        Version History
                    </h2>
                    <p className="text-sm text-zinc-500 mt-1">
                        Create snapshots of your brand settings and rollback anytime.
                    </p>
                </div>
                <button
                    onClick={() => setIsCreateModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors text-sm font-medium shadow-sm"
                >
                    <Plus size={16} />
                    Create Version
                </button>
            </div>

            {/* Timeline */}
            <VersionTimeline
                versions={versions}
                loading={loading}
                onView={setViewTarget}
                onCompare={handleCompare}
                onRestore={setRestoreTarget}
                onDelete={(v) => deleteVersion(v.id)}
                isRestoring={restoring}
            />

            {/* Modals */}
            <CreateVersionModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onCreate={createVersion}
            />

            <RestoreVersionModal
                isOpen={!!restoreTarget}
                version={restoreTarget}
                onClose={() => setRestoreTarget(null)}
                onConfirm={(v) => restoreVersion(v.id)}
            />

            <VersionDetailsModal
                isOpen={!!viewTarget}
                version={viewTarget}
                workspaceId={workspaceId}
                onClose={() => setViewTarget(null)}
            />

            <CompareVersionsView
                isOpen={!!compareTarget}
                versionA={currentVersion} // Main/Left is always current
                versionB={compareTarget}  // Secondary/Right is the historical one
                workspaceId={workspaceId}
                onClose={() => setCompareTarget(null)}
            />
        </div>
    );
};
