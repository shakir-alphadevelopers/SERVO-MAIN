import React, { useRef, useState } from 'react';
import { UploadProgress } from '@/types/campaign';

interface Props {
    onUpload: (files: File[]) => void;
    uploads: Record<string, UploadProgress>;
    onCancelUpload?: (fileName: string) => void;
}

export default function ImageUploader({ onUpload, uploads }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);

    const activeUploads = Object.values(uploads);

    function handleDrop(e: React.DragEvent) {
        e.preventDefault();
        setDragOver(false);

        if (e.dataTransfer.files.length > 0) {
            onUpload(Array.from(e.dataTransfer.files));
        }
    }

    function handleDragOver(e: React.DragEvent) {
        e.preventDefault();
        setDragOver(true);
    }

    function handleDragLeave() {
        setDragOver(false);
    }

    function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
        if (e.target.files && e.target.files.length > 0) {
            onUpload(Array.from(e.target.files));
        }
        e.target.value = '';
    }

    function handleClick() {
        fileInputRef.current?.click();
    }

    if (activeUploads.length > 0) {
        return (
            <div className="multi-upload-progress" style={{ padding: '24px', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <p style={{ fontWeight: 600, marginBottom: '16px' }}>Uploading {activeUploads.length} images...</p>
                {activeUploads.map(upload => (
                    <div key={upload.fileName} className="upload-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                        <span className="status-icon">
                            {upload.status === 'success' ? '✅' :
                                upload.status === 'error' ? '❌' : '⏳'}
                        </span>
                        <span className="filename" style={{ flex: 1, fontSize: '0.9rem' }}>{upload.fileName}</span>
                        {upload.status === 'uploading' && (
                            <div className="mini-progress" style={{ width: '100px', height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                                <div className="fill" style={{ width: `${upload.progress}%`, height: '100%', background: '#6366f1' }} />
                            </div>
                        )}
                        {upload.status === 'uploading' && <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{Math.round(upload.progress)}%</span>}
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div
            className={`image-uploader ${dragOver ? 'drag-over' : ''}`}
            style={{
                border: '2px dashed #e2e8f0', borderRadius: '12px', padding: '40px', textAlign: 'center', cursor: 'pointer', background: dragOver ? '#eef2ff' : '#f8fafc', borderColor: dragOver ? '#6366f1' : '#e2e8f0'
            }}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={handleClick}
        >
            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileSelect}
                style={{ display: 'none' }}
            />

            <div className="icon" style={{ fontSize: '32px', marginBottom: '12px' }}>🖼️</div>
            <p className="main-text" style={{ fontWeight: 500 }}>Drag & drop images here</p>
            <p className="helper-text" style={{ color: '#64748b' }}>or click to browse</p>
            <p className="constraints" style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '12px' }}>JPG, PNG, WebP • Max 5MB per image</p>

            <button className="choose-file-btn" type="button" style={{ marginTop: '16px', background: 'white', border: '1px solid #e2e8f0', padding: '8px 16px', borderRadius: '6px' }}>
                Choose Images
            </button>
        </div>
    );
}
