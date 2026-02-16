import React, { useRef, useState } from 'react';
import { UploadProgress } from '@/types/campaign';
import UploadProgressComponent from './UploadProgress';

interface Props {
    onUpload: (files: File[]) => void;
    uploads: Record<string, UploadProgress>;
    onCancelUpload?: (fileName: string) => void;
}

export default function BriefUploader({ onUpload, uploads, onCancelUpload }: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [dragOver, setDragOver] = useState(false);

    const activeUploads = Object.values(uploads);
    const hasActiveUploads = activeUploads.length > 0;

    function handleDrop(e: React.DragEvent) {
        e.preventDefault();
        setDragOver(false);

        const droppedFiles = Array.from(e.dataTransfer.files);
        if (droppedFiles.length > 0) {
            onUpload(droppedFiles);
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
            const selectedFiles = Array.from(e.target.files);
            onUpload(selectedFiles);
        }
        // Reset input
        e.target.value = '';
    }

    function handleClick() {
        fileInputRef.current?.click();
    }

    if (hasActiveUploads) {
        return (
            <div className="upload-progress-container">
                {activeUploads.map(upload => (
                    <UploadProgressComponent
                        key={upload.fileName}
                        upload={upload}
                        onCancel={() => onCancelUpload?.(upload.fileName)}
                    />
                ))}
            </div>
        );
    }

    return (
        <div
            className={`uploader ${dragOver ? 'drag-over' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={handleClick}
            role="button"
            tabIndex={0}
            aria-label="Upload PDF brief drag and drop zone"
        >
            <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.txt,.ppt,.pptx"
                id="brief-upload-input"
                aria-label="Upload brief"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
            />

            <div className="icon">📄</div>
            <p className="main-text">Drag & drop your brief here</p>
            <p className="helper-text">or click to browse</p>
            <p className="constraints">Supported: PDF, Word, PowerPoint, Text • Max 10MB</p>

            <button className="choose-file-btn" type="button">
                Choose File
            </button>
        </div>
    );
}
