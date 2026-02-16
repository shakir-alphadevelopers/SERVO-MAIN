import React, { useState } from 'react';
import { Campaign, CampaignFile, CampaignFolder } from '@/types/campaign';
import { uploadCampaignAsset, deleteCampaignFile, createCampaignFolder, moveFilesToFolder, deleteCampaignFolder } from '@/services/campaigns';
import { useFileUpload } from '@/hooks/useFileUpload';

import ImageUploader from './ImageUploader';
import ImageGallery from './ImageGallery';
import ImageLightbox from './ImageLightbox';
import DeleteConfirmModal from './DeleteConfirmModal';

interface Props {
    campaign: Campaign;
    workspaceId: string;
    userId: string;
    onUpdate: () => void;
}

export default function ReferenceSection({ campaign, workspaceId, userId, onUpdate }: Props) {
    const { uploads, startUpload, updateProgress, setSuccess, setError, clearUpload } = useFileUpload();
    const [deleteImage, setDeleteImage] = useState<CampaignFile | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

    // Derived Data
    const allReferences = campaign.files?.references || [];
    const allFolders = campaign.folders?.filter(f => f.type === 'reference') || [];

    const currentReferences = allReferences.filter(f =>
        currentFolderId ? f.folderId === currentFolderId : !f.folderId
    );
    const currentFolders = currentFolderId ? [] : allFolders;

    const currentFolder = allFolders.find(f => f.id === currentFolderId);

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
        if (selectedIds.size === currentReferences.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(currentReferences.map(f => f.id)));
        }
    }

    async function handleGroup() {
        const folderName = window.prompt("Enter new folder name:");
        if (!folderName) return;

        try {
            const newFolder = await createCampaignFolder(workspaceId, campaign.id, folderName, 'reference');

            const fileIds = Array.from(selectedIds);
            await moveFilesToFolder(workspaceId, campaign.id, fileIds, newFolder.id, 'reference');

            setSelectedIds(new Set());
            onUpdate();
        } catch (e) {
            console.error(e);
            alert("Failed to group files");
        }
    }

    async function handleBulkDelete() {
        if (!window.confirm(`Delete ${selectedIds.size} images?`)) return;

        const filesToDelete = currentReferences.filter(f => selectedIds.has(f.id));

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
        // Upload multiple files
        const uploadPromises = files.map(async (file) => {
            startUpload(file.name);

            try {
                const { promise } = uploadCampaignAsset(
                    workspaceId,
                    campaign.id,
                    file,
                    'reference',
                    userId,
                    (progress) => updateProgress(file.name, progress)
                );

                const uploadedFile = await promise;
                setSuccess(file.name);

                if (currentFolderId) {
                    await moveFilesToFolder(workspaceId, campaign.id, [uploadedFile.id], currentFolderId, 'reference');
                }
            } catch (error: any) {
                console.error(error);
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
                await deleteCampaignFolder(workspaceId, campaign.id, folder.id, 'reference');
                onUpdate();
            } catch (error) {
                console.error(error);
                alert("Failed to delete folder");
            }
        }
    }

    async function handleDelete() {
        if (!deleteImage) return;

        try {
            await deleteCampaignFile(workspaceId, campaign.id, deleteImage);
            setDeleteImage(null);
            onUpdate();
        } catch (error: any) {
            alert(error.message);
        }
    }

    function handleView(index: number) {
        // Could open a lightbox
        const image = currentReferences[index];
        window.open(image.url, '_blank');
    }

    return (
        <section className="reference-section">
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
                        <span className="icon">🎨</span>
                        {currentFolder ? currentFolder.name : 'References'}
                    </h2>
                </div>
                {(currentReferences.length > 0 || currentFolders.length > 0) && (
                    <button
                        onClick={selectAll}
                        style={{ fontSize: '0.8rem', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer' }}
                    >
                        {selectedIds.size === currentReferences.length && currentReferences.length > 0 ? 'Deselect All' : 'Select All'}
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

                <ImageUploader
                    onUpload={handleUpload}
                    uploads={uploads}
                    onCancelUpload={clearUpload}
                />

                {(currentReferences.length > 0 || currentFolders.length > 0) ? (
                    <ImageGallery
                        images={currentReferences}
                        folders={currentFolders}
                        selectedIds={selectedIds}
                        onToggle={toggleSelection}
                        onView={handleView}
                        onDelete={setDeleteImage}
                        onFolderClick={(folder) => setCurrentFolderId(folder.id)}
                        onDeleteFolder={handleDeleteFolder}
                    />
                ) : (
                    Object.keys(uploads).length === 0 && (
                        <div className="empty-state" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                            No references uploaded yet
                        </div>
                    )
                )}
            </div>

            {deleteImage && (
                <DeleteConfirmModal
                    fileName={deleteImage.name}
                    onConfirm={handleDelete}
                    onCancel={() => setDeleteImage(null)}
                />
            )}
        </section>
    );
}
