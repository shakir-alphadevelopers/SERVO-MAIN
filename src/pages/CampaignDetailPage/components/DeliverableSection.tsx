import React, { useState } from 'react';
import { Campaign, CampaignFile, CampaignFolder } from '@/types/campaign';
import { createCampaignFolder, deleteCampaignFile, uploadCampaignDeliverable, moveFilesToFolder, deleteCampaignFolder } from '@/services/campaigns';
import { useFileUpload } from '@/hooks/useFileUpload';

import DeliverableUploader from './DeliverableUploader';
import FileList from './FileList';
import DeleteConfirmModal from './DeleteConfirmModal';

interface Props {
    campaign: Campaign;
    workspaceId: string;
    userId: string;
    onUpdate: () => void;
}

// New component for the empty state
function DeliverableEmptyState() {
    return (
        <div className="empty-state">
            <div className="icon" style={{ fontSize: '24px', marginBottom: '8px' }}>📦</div>
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#374151' }}>No deliverables uploaded yet</h3>
            <p style={{ fontSize: '13px', color: '#6B7280' }}>Upload final campaign packages and assets</p>
        </div>
    );
}

export default function DeliverableSection({ campaign, workspaceId, userId, onUpdate }: Props) {
    const { uploads, startUpload, updateProgress, setSuccess, setError, clearUpload } = useFileUpload();
    const [deleteFile, setDeleteFile] = useState<CampaignFile | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

    // Derived Data
    const allDeliverables = campaign.files?.deliverables || [];
    const allFolders = campaign.folders?.filter(f => f.type === 'deliverable') || [];

    const currentDeliverables = allDeliverables.filter(f =>
        currentFolderId ? f.folderId === currentFolderId : !f.folderId
    );
    const currentFolders = currentFolderId ? [] : allFolders;

    const currentFolder = allFolders.find(f => f.id === currentFolderId);
    const hasActiveUploads = Object.keys(uploads).length > 0;

    // Selection Handlers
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
        if (selectedIds.size === currentDeliverables.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(currentDeliverables.map(f => f.id)));
        }
    }

    async function handleGroup() {
        const folderName = window.prompt("Enter new folder name:");
        if (!folderName) return;

        try {
            const newFolder = await createCampaignFolder(workspaceId, campaign.id, folderName, 'deliverable');

            const fileIds = Array.from(selectedIds);
            await moveFilesToFolder(workspaceId, campaign.id, fileIds, newFolder.id, 'deliverable');

            setSelectedIds(new Set());
            onUpdate();
        } catch (e) {
            console.error(e);
            alert("Failed to group files");
        }
    }

    async function handleBulkDelete() {
        if (!window.confirm(`Delete ${selectedIds.size} files?`)) return;

        const filesToDelete = currentDeliverables.filter(f => selectedIds.has(f.id));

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
                const { promise } = uploadCampaignDeliverable(
                    workspaceId,
                    campaign.id,
                    file,
                    userId,
                    (progress) => updateProgress(file.name, progress)
                );

                const uploadedFile = await promise;
                setSuccess(file.name);

                if (currentFolderId) {
                    await moveFilesToFolder(workspaceId, campaign.id, [uploadedFile.id], currentFolderId, 'deliverable');
                }
            } catch (error: any) {
                setError(file.name, error.message);
            }
        });

        await Promise.all(uploadPromises);
        onUpdate();
    }

    // New folder delete function
    async function handleDeleteFolder(folder: CampaignFolder) {
        if (window.confirm(`Delete folder "${folder.name}"? Files inside will be moved to the main list.`)) {
            try {
                await deleteCampaignFolder(workspaceId, campaign.id, folder.id, 'deliverable');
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
        <section className="deliverable-section">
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
                        <span className="icon">📦</span>
                        {currentFolder ? currentFolder.name : 'Final Deliverables'}
                    </h2>
                </div>
                {currentDeliverables.length > 0 && (
                    <button
                        onClick={selectAll}
                        style={{ fontSize: '0.8rem', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                        {selectedIds.size === currentDeliverables.length ? 'Deselect All' : 'Select All'}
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

                <DeliverableUploader
                    onUpload={handleUpload}
                    uploads={uploads}
                    onCancelUpload={clearUpload}
                />

                {(currentDeliverables.length > 0 || currentFolders.length > 0) ? (
                    <FileList
                        files={currentDeliverables}
                        folders={currentFolders}
                        selectedIds={selectedIds}
                        onToggle={toggleSelection}
                        onDownload={handleDownload}
                        onDelete={setDeleteFile}
                        onFolderClick={(folder) => setCurrentFolderId(folder.id)}
                        onDeleteFolder={handleDeleteFolder}
                    />
                ) : (
                    !hasActiveUploads && <DeliverableEmptyState />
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
