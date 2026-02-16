import React from 'react';
import { CampaignFile } from '@/types/campaign';
import { formatDistanceToNow } from 'date-fns';

interface Props {
    file: CampaignFile;
    selected?: boolean;
    onSelect?: (selected: boolean) => void;
    onDownload: () => void;
    onDelete: () => void;
}

const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();

    switch (ext) {
        case 'pdf': return '📄'; // PDF
        case 'doc':
        case 'docx': return '📝'; // Word
        case 'ppt':
        case 'pptx': return '📊'; // PPT
        case 'txt': return '📃'; // Text
        default: return '📎'; // Generic
    }
};

export default function FileItem({ file, selected, onSelect, onDownload, onDelete }: Props) {
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(1);
    const uploadedAt = file.uploadedAt instanceof Date ? file.uploadedAt : new Date(file.uploadedAt);
    const uploadedAgo = formatDistanceToNow(uploadedAt, { addSuffix: true });

    let icon = getFileIcon(file.name);
    if (file.type === 'deliverable') icon = '📦';
    if (file.type === 'reference') icon = '🖼️';
    if (file.type === 'brief') icon = '📄';

    const isPreviewable = /\.(pdf|docx?|pptx?|txt)$/i.test(file.name);

    const handlePreview = () => {
        if (!file.url) return;

        // PDF and images open natively
        if (file.mimeType === 'application/pdf' || file.mimeType.startsWith('image/')) {
            window.open(file.url, '_blank');
        }
        // Office docs use Google Viewer
        else if (/\.(docx?|pptx?)$/i.test(file.name) || file.mimeType.includes('application/vn')) {
            const viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(file.url)}&embedded=true`;
            window.open(viewerUrl, '_blank');
        }
        // Fallback
        else {
            window.open(file.url, '_blank');
        }
    };

    return (
        <div className={`file-item ${selected ? 'selected' : ''}`}>
            <div className="file-select">
                <input
                    type="checkbox"
                    checked={selected || false}
                    onChange={(e) => onSelect?.(e.target.checked)}
                    aria-label={`Select ${file.name}`}
                />
            </div>

            <div className="file-icon">
                <span>{icon}</span>
            </div>

            <div className="file-info">
                <div className="file-name">{file.name}</div>
                <div className="file-meta">
                    {fileSizeMB} MB • Uploaded {uploadedAgo}
                </div>
            </div>

            <div className="file-actions">
                {isPreviewable && (
                    <button
                        className="action-btn view-btn"
                        onClick={handlePreview}
                        aria-label={`View ${file.name}`}
                        title="View"
                        style={{ marginRight: '4px' }}
                    >
                        👁️
                    </button>
                )}
                <button
                    className="action-btn download-btn"
                    onClick={onDownload}
                    aria-label={`Download ${file.name}`}
                    title="Download"
                >
                    ⬇
                </button>
                <button
                    className="action-btn delete-btn"
                    onClick={onDelete}
                    aria-label={`Delete ${file.name}`}
                    title="Delete"
                >
                    🗑
                </button>
            </div>
        </div>
    );
}
