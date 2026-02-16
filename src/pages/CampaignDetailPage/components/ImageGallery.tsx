import React from 'react';
import { CampaignFile, CampaignFolder } from '@/types/campaign';
import ImageCard from './ImageCard';

interface Props {
    images: CampaignFile[];
    folders?: CampaignFolder[];
    selectedIds?: Set<string>;
    onToggle?: (id: string) => void;
    onView: (index: number) => void;
    onDelete: (image: CampaignFile) => void;
    onFolderClick?: (folder: CampaignFolder) => void;
    onDeleteFolder?: (folder: CampaignFolder) => void;
}

export default function ImageGallery({ images, folders = [], selectedIds, onToggle, onView, onDelete, onFolderClick, onDeleteFolder }: Props) {
    return (
        <div className="image-gallery">
            <h3>Reference Images ({images.length + folders.length})</h3>

            <div className="image-grid">
                {folders.map(folder => (
                    <div
                        key={folder.id}
                        className="folder-card"
                        onClick={() => onFolderClick?.(folder)}
                        style={{
                            aspectRatio: '1',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            position: 'relative'
                        }}
                    >
                        <div style={{ fontSize: '32px', marginBottom: '8px' }}>📁</div>
                        <span style={{ fontWeight: 600, fontSize: '0.9rem', textAlign: 'center', padding: '0 8px' }}>{folder.name}</span>

                        {onDeleteFolder && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteFolder(folder);
                                }}
                                style={{
                                    position: 'absolute',
                                    top: '8px',
                                    right: '8px',
                                    background: 'white',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '50%',
                                    width: '24px',
                                    height: '24px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    fontSize: '0.8rem'
                                }}
                                title="Delete Folder"
                            >
                                🗑
                            </button>
                        )}
                    </div>
                ))}

                {images.map((image, index) => (
                    <ImageCard
                        key={image.id}
                        image={image}
                        selected={selectedIds?.has(image.id)}
                        onSelect={() => onToggle?.(image.id)}
                        onView={() => onView(index)}
                        onDelete={() => onDelete(image)}
                    />
                ))}
            </div>
        </div>
    );
}
