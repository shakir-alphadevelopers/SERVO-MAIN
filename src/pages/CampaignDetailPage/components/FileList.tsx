import React from 'react';
import { CampaignFile, CampaignFolder } from '@/types/campaign';
import FileItem from './FileItem';

interface Props {
    files: CampaignFile[];
    folders?: CampaignFolder[];
    selectedIds?: Set<string>;
    onToggle?: (id: string) => void;
    onDownload: (file: CampaignFile) => void;
    onDelete: (file: CampaignFile) => void;
    onFolderClick?: (folder: CampaignFolder) => void;
    onDeleteFolder?: (folder: CampaignFolder) => void;
}

export default function FileList({ files, folders = [], selectedIds, onToggle, onDownload, onDelete, onFolderClick, onDeleteFolder }: Props) {
    return (
        <div className="file-list">
            <h3>Uploaded Files ({files.length + folders.length})</h3>

            <div className="file-items">
                {folders.map(folder => (
                    <div
                        key={folder.id}
                        className="file-item folder-item"
                        onClick={() => onFolderClick?.(folder)}
                        style={{ cursor: 'pointer', background: '#f8fafc', border: '1px solid #e2e8f0' }}
                    >
                        <div className="file-info" style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                            <div className="file-icon" style={{ fontSize: '24px' }}>📁</div>
                            <div className="file-details">
                                <p className="file-name" style={{ fontWeight: 600 }}>{folder.name}</p>
                                <p className="file-meta" style={{ fontSize: '0.8rem', color: '#64748b' }}>Folder</p>
                            </div>
                        </div>
                        {onDeleteFolder && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteFolder(folder);
                                }}
                                className="action-btn delete-btn"
                                title="Delete Folder"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem', color: '#cbd5e1', padding: '4px' }}
                            >
                                <span style={{ filter: 'grayscale(1)' }}>🗑</span>
                            </button>
                        )}
                    </div>
                ))}

                {files.map(file => (
                    <FileItem
                        key={file.id}
                        file={file}
                        selected={selectedIds?.has(file.id)}
                        onSelect={() => onToggle?.(file.id)}
                        onDownload={() => onDownload(file)}
                        onDelete={() => onDelete(file)}
                    />
                ))}
            </div>
        </div>
    );
}
