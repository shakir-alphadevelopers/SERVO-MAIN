import React, { useRef, useState } from 'react';
import { Upload, FileImage, AlertCircle } from 'lucide-react';

interface UploadDropZoneProps {
    onFilesSelected: (files: File[]) => void;
    disabled?: boolean;
    error?: string;
}

export function UploadDropZone({
    onFilesSelected,
    disabled = false,
    error
}: UploadDropZoneProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragActive, setIsDragActive] = useState(false);

    const handleDragEnter = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setIsDragActive(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);

        if (disabled) return;

        const files = Array.from(e.dataTransfer.files).filter(
            file => ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)
        );

        if (files.length > 0) {
            onFilesSelected(files);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            onFilesSelected(files);
        }
        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleClick = () => {
        if (!disabled) {
            fileInputRef.current?.click();
        }
    };

    return (
        <div>
            <div
                className={`
          relative border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer group flex flex-col items-center justify-center min-h-[300px]
          ${isDragActive
                        ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]'
                        : 'border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-white'
                    }
          ${error ? 'border-red-500 bg-red-50' : ''}
          ${disabled ? 'opacity-50 cursor-not-allowed grayscale' : ''}
        `}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={handleClick}
            >
                <div className={`p-4 rounded-full mb-6 transition-colors ${isDragActive ? 'bg-indigo-100 text-indigo-600' : 'bg-white text-slate-400 shadow-sm group-hover:text-indigo-500 group-hover:scale-110 duration-300'}`}>
                    <Upload className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-bold text-slate-900 mb-2">
                    {isDragActive ? 'Drop files here' : 'Drop banner images here'}
                </h3>

                <p className="text-sm text-slate-500 font-medium mb-6">
                    or click to browse from your device
                </p>

                <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-wider text-slate-400 bg-white/50 px-4 py-2 rounded-full border border-slate-200">
                    <span>JPG, PNG, GIF, WEBP</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span>Max 5MB</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span>Max 20 Files</span>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={handleFileSelect}
                    disabled={disabled}
                />
            </div>

            {error && (
                <div className="flex items-center gap-2 mt-3 text-red-500 text-sm font-bold bg-red-50 p-3 rounded-lg animate-in slide-in-from-top-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            )}
        </div>
    );
}
