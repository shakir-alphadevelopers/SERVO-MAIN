import React, { useState } from 'react';
import { Campaign, CampaignFile, CampaignFolder } from '@/types/campaign';
import { uploadCampaignBrief, deleteCampaignFile, createCampaignFolder, moveFilesToFolder, deleteCampaignFolder } from '@/services/campaigns';
import { useFileUpload } from '@/hooks/useFileUpload';

import BriefUploader from './BriefUploader';
import FileList from './FileList';
import DeleteConfirmModal from './DeleteConfirmModal';
import BriefEmptyState from './BriefEmptyState';

interface Props {
    campaign: Campaign;
    workspaceId: string;
    userId: string;
    onUpdate: () => void;
}

export default function BriefSection({ campaign, workspaceId, userId, onUpdate }: Props) {
    const { uploads, startUpload, updateProgress, setSuccess, setError, clearUpload } = useFileUpload();
    const [deleteFile, setDeleteFile] = useState<CampaignFile | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

    // Derived derived data
    const allBriefs = campaign.files?.briefs || [];
    const allFolders = campaign.folders?.filter(f => f.type === 'brief') || [];

    // Filter by current folder
    const currentBriefs = allBriefs.filter(f =>
        currentFolderId ? f.folderId === currentFolderId : !f.folderId
    );
    const currentFolders = currentFolderId ? [] : allFolders; // Only show folders at root level for now (no nested folders yet)

    const hasActiveUploads = Object.keys(uploads).length > 0;
    const currentFolder = allFolders.find(f => f.id === currentFolderId);

    // Selection Handlers (scoped to current view?)
    // If we select files, they are in current view.
    function toggleSelection(id: string) {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedIds(newSelected);
    }

    function selectAll() {
        if (selectedIds.size === currentBriefs.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(currentBriefs.map(f => f.id)));
        }
    }

    async function handleGroup() {
        const folderName = window.prompt("Enter new folder name:");
        if (!folderName) return;

        try {
            // 1. Create Folder
            const newFolder = await createCampaignFolder(workspaceId, campaign.id, folderName, 'brief');

            // 2. Move selected files
            const fileIds = Array.from(selectedIds);
            await moveFilesToFolder(workspaceId, campaign.id, fileIds, newFolder.id, 'brief');

            setSelectedIds(new Set());
            onUpdate();
        } catch (e) {
            console.error(e);
            alert("Failed to group files");
        }
    }

    async function handleBulkDelete() {
        if (!window.confirm(`Delete ${selectedIds.size} files?`)) return;

        const filesToDelete = currentBriefs.filter(f => selectedIds.has(f.id));

        for (const file of filesToDelete) {
            try {
                await deleteCampaignFile(workspaceId, campaign.id, file);
            } catch (error) {
                console.error('Failed to delete', file.name, error);
            }
        }

        setSelectedIds(new Set());
        onUpdate();
    }

    async function handleUpload(files: File[]) {
        const uploadPromises = files.map(async (file) => {
            startUpload(file.name);
            try {
                const { promise } = uploadCampaignBrief(
                    workspaceId,
                    campaign.id,
                    file,
                    userId,
                    (progress) => updateProgress(file.name, progress)
                );

                const uploadedFile = await promise;
                setSuccess(file.name);

                // If inside a folder, move it there immediately?
                // Currently uploadCampaignBrief adds it to root.
                // We should move it if currentFolderId is set.
                if (currentFolderId) {
                    await moveFilesToFolder(workspaceId, campaign.id, [uploadedFile.id], currentFolderId, 'brief');
                }

            } catch (error: any) {
                setError(file.name, error.message);
            }
        });

        await Promise.all(uploadPromises);
        onUpdate();
    }

    // ... handle individual delete ...
    async function handleDeleteFolder(folder: CampaignFolder) {
        if (window.confirm(`Delete folder "${folder.name}"? Files inside will be moved to the main list.`)) {
            try {
                await deleteCampaignFolder(workspaceId, campaign.id, folder.id, 'brief');
                onUpdate();
            } catch (error) {
                console.error(error);
                alert("Failed to delete folder");
            }
        }
    }

    async function handleDelete() {
        if (!deleteFile) return;

        try {
            await deleteCampaignFile(workspaceId, campaign.id, deleteFile);
            setDeleteFile(null);
            onUpdate();
        } catch (error: any) {
            alert(error.message);
        }
    }

    function handleDownload(file: CampaignFile) {
        window.open(file.url, '_blank');
    }

    return (
        <section className="brief-section">
            <div className="section-header" style={{ justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {currentFolderId && (
                        <button
                            onClick={() => setCurrentFolderId(null)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem' }}
                        >
                            ←
                        </button>
                    )}
                    <h2>
                        <span className="icon">📄</span>
                        {currentFolder ? currentFolder.name : 'Creative Brief'}
                    </h2>
                </div>
                {currentBriefs.length > 0 && (
                    <button
                        onClick={selectAll}
                        style={{ fontSize: '0.8rem', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                        {selectedIds.size === currentBriefs.length ? 'Deselect All' : 'Select All'}
                    </button>
                )}
            </div>

            <div className="section-content">
                {selectedIds.size > 0 && (
                    <div className="bulk-actions-bar" style={{
                        background: '#f8fafc', padding: '12px', borderRadius: '8px', marginBottom: '16px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #e2e8f0'
                    }}>
                        <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{selectedIds.size} selected</span>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                                className="action-btn"
                                style={{ background: 'white', border: '1px solid #e2e8f0', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}
                                onClick={handleGroup}
                            >
                                📁 Group
                            </button>
                            <button
                                className="action-btn delete-btn"
                                style={{ background: '#fee2e2', color: '#ef4444', border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}
                                onClick={handleBulkDelete}
                            >
                                Delete ({selectedIds.size})
                            </button>
                        </div>
                    </div>
                )}

                <BriefUploader
                    onUpload={handleUpload}
                    uploads={uploads}
                    onCancelUpload={clearUpload}
                />

                {(currentBriefs.length > 0 || currentFolders.length > 0) ? (
                    <FileList
                        files={currentBriefs}
                        folders={currentFolders}
                        selectedIds={selectedIds}
                        onToggle={toggleSelection}
                        onDownload={handleDownload}
                        onDelete={setDeleteFile}
                        onFolderClick={(folder) => setCurrentFolderId(folder.id)}
                        onDeleteFolder={handleDeleteFolder}
                    />
                ) : (
                    !hasActiveUploads && <BriefEmptyState />
                )}
            </div>

            {deleteFile && (
                <DeleteConfirmModal
                    fileName={deleteFile.name}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteFile(null)}
                />
            )}
        </section>
    );
}
