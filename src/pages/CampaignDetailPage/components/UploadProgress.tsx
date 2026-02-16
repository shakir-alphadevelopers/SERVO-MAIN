import React from 'react';
import { UploadProgress as UploadProgressType } from '@/types/campaign';

interface Props {
    upload: UploadProgressType;
    onCancel?: () => void;
}

export default function UploadProgress({ upload, onCancel }: Props) {
    const { fileName, progress, status, error } = upload;

    if (status === 'success') {
        return (
            <div className="upload-status upload-status--success">
                <div className="icon">✅</div>
                <div>
                    <p style={{ margin: 0, fontWeight: 500 }}>Upload successful!</p>
                    <p className="filename" style={{ margin: 0, fontSize: '0.9rem' }}>{fileName}</p>
                </div>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className="upload-status upload-status--error" style={{ background: '#fef2f2', borderColor: '#fca5a5', color: '#991b1b', padding: '16px', borderRadius: '8px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div className="icon">⚠️</div>
                    <div>
                        <p style={{ margin: 0, fontWeight: 500 }}>Upload failed</p>
                        <p className="error-message" style={{ margin: 0, fontSize: '0.9rem' }}>{error}</p>
                    </div>
                </div>
                {/* Retry logic would require repassing the file, which is complex here. Simple cancel/close is better */}
                <button className="retry-btn" onClick={onCancel} style={{ marginTop: '8px', background: 'white', border: '1px solid #fca5a5', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>
                    Dismiss
                </button>
            </div>
        );
    }

    return (
        <div className="upload-progress">
            <p className="uploading-text">Uploading {fileName}...</p>

            <div className="progress-bar-container">
                <div className="progress-bar">
                    <div
                        className="progress-fill"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                <span className="progress-percentage">{Math.round(progress)}%</span>
            </div>

            <button className="cancel-btn" onClick={onCancel}>Cancel Upload</button>
        </div>
    );
}
