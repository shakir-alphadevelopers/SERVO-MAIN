import React from 'react';
import { BannerSetUploader } from './BannerSetUploader';

interface UploadTabProps {
    onUploadComplete?: () => void;
}

export function UploadTab({ onUploadComplete }: UploadTabProps) {
    return (
        <div className="max-w-5xl mx-auto py-8 px-4">
            <div className="mb-8">
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Upload Banner Set</h2>
                <p className="text-lg text-slate-500 mt-2 max-w-2xl">
                    Upload multiple banner sizes as a unified set. Our system will automatically detect sizes and validate them against industry standards.
                </p>
            </div>

            <BannerSetUploader onUploadComplete={onUploadComplete} />
        </div>
    );
}
