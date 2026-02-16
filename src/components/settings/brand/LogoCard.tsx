import React, { useRef, useState, useEffect } from 'react';
import {
    Image as ImageIcon,
    Upload,
    Loader2,
    Check,
    RefreshCw,
    Download,
    Trash2,
    XCircle
} from 'lucide-react';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { StorageService } from '@/services/storage';

type LogoType = 'primary' | 'secondary' | 'favicon';

interface LogoCardProps {
    type: LogoType;
    title: string;
    description: string;
    recommendation: string;
    logoUrl: string | null;
    onUpload: (type: LogoType, file: File) => Promise<void>;
    onDelete: (type: LogoType) => Promise<void>;
    onDownload: (type: LogoType, url: string) => void;
    isLoading: boolean;
}

export function LogoCard({
    type,
    title,
    description,
    recommendation,
    logoUrl,
    onUpload,
    onDelete,
    onDownload,
    isLoading
}: LogoCardProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [fileSize, setFileSize] = useState<string | null>(null);

    // Reset local state when logoUrl changes (e.g. after successful upload/delete)
    useEffect(() => {
        if (logoUrl) {
            setIsUploading(false);
            setUploadProgress(0);
            setUploadError(null);

            // Fetch size
            fetch(logoUrl, { method: 'HEAD' })
                .then(res => {
                    const size = res.headers.get('Content-Length');
                    if (size) {
                        const kb = Math.round(parseInt(size) / 1024);
                        setFileSize(`${kb} KB`);
                    }
                })
                .catch(() => setFileSize(null));

        } else {
            setFileSize(null);
        }
    }, [logoUrl]);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        setUploadError(null);
        setUploadProgress(0); // Reset

        // Fake progress for improved UX since we don't have real-time stream easily
        const interval = setInterval(() => {
            setUploadProgress(p => Math.min(p + 10, 90));
        }, 150);

        try {
            await onUpload(type, file);
            setUploadProgress(100);
            clearInterval(interval);
            // Success state handled by useEffect on logoUrl change
        } catch (err: any) {
            clearInterval(interval);
            setUploadError(err.message || 'Upload failed');
            setIsUploading(false);
        } finally {
            // Clear input so same file can be selected again if needed
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleRetry = () => {
        setUploadError(null);
        setIsUploading(false);
        fileInputRef.current?.click();
    };

    const handleDelete = async () => {
        await onDelete(type);
        setShowDeleteModal(false);
    };

    // 1. Error State
    if (uploadError) {
        return (
            <div className="border border-rose-200 rounded-[2rem] p-8 bg-rose-50/50 flex flex-col items-center text-center h-full min-h-[280px]">
                <XCircle className="w-12 h-12 text-rose-500 mb-4" />
                <h4 className="font-bold text-rose-900 mb-1">Upload Failed</h4>
                <p className="text-xs text-rose-600 mb-6 max-w-[200px]">{uploadError}</p>
                <button
                    onClick={handleRetry}
                    className="px-6 py-2.5 bg-white border border-rose-200 text-rose-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-rose-50 transition-all shadow-sm"
                >
                    Try Again
                </button>
            </div>
        );
    }

    // 2. Uploading State
    if (isUploading) {
        return (
            <div className="border-2 border-indigo-100 rounded-[2rem] p-8 bg-indigo-50/30 flex flex-col items-center justify-center text-center h-full min-h-[280px]">
                <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mb-6" />
                <p className="font-bold text-slate-900 mb-1">Uploading...</p>
                <p className="text-xs text-slate-500 font-bold mb-6">{uploadProgress}%</p>

                <div className="w-32 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-indigo-500 transition-all duration-300 ease-out"
                        style={{ width: `${uploadProgress}%` }}
                    />
                </div>
            </div>
        );
    }

    // 3. Uploaded State
    if (logoUrl) {
        return (
            <div className="group border border-slate-200 rounded-[2rem] p-6 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-50 transition-all bg-white flex flex-col items-center h-full min-h-[280px] relative">
                <div className="w-full aspect-[4/3] bg-slate-50 rounded-2xl mb-6 flex items-center justify-center p-6 border border-slate-100 relative overflow-hidden">
                    {/* Checkerboard pattern for transparency */}
                    <div className="absolute inset-0 opacity-[0.4]"
                        style={{
                            backgroundImage: 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                            backgroundSize: '20px 20px',
                            backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
                        }}
                    />
                    <img
                        src={logoUrl}
                        alt={`${title} Preview`}
                        className="max-w-full max-h-full object-contain relative z-10"
                    />
                </div>

                <div className="text-center w-full mb-6">
                    <h4 className="font-bold text-slate-900 flex items-center justify-center gap-2 mb-1">
                        {title}
                        <div className="bg-emerald-100 text-emerald-600 rounded-full p-0.5">
                            <Check className="w-3 h-3" />
                        </div>
                    </h4>
                    {fileSize && (
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{fileSize}</p>
                    )}
                </div>

                {/* Actions Overlay / Bottom Bar */}
                <div className="flex items-center gap-2 w-full mt-auto">
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 py-2 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 group/btn"
                        title="Replace"
                    >
                        <RefreshCw className="w-3.5 h-3.5 group-hover/btn:rotate-180 transition-transform" /> Replace
                    </button>
                    <button
                        onClick={() => onDownload(type, logoUrl)}
                        className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-lg transition-all"
                        title="Download"
                    >
                        <Download className="w-4 h-4" />
                    </button>
                    <button
                        onClick={() => setShowDeleteModal(true)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-lg transition-all"
                        title="Delete"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept={type === 'favicon' ? ".ico,.png,.svg" : "image/png,image/jpeg,image/svg+xml"}
                    className="hidden"
                    onChange={handleFileSelect}
                />

                {showDeleteModal && (
                    <DeleteConfirmModal
                        title="Delete Logo?"
                        message={`Are you sure you want to delete the ${title}? This action cannot be undone.`}
                        onConfirm={handleDelete}
                        onCancel={() => setShowDeleteModal(false)}
                    />
                )}
            </div>
        );
    }

    // 4. Empty State
    return (
        <div className="border border-slate-200 border-dashed rounded-[2rem] p-8 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all flex flex-col items-center text-center h-full min-h-[280px] group cursor-pointer"
            onClick={() => fileInputRef.current?.click()}>
            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-white group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-indigo-100 transition-all">
                <ImageIcon className="w-8 h-8 text-slate-300 group-hover:text-indigo-500 transition-colors" />
            </div>

            <div className="mb-8">
                <h4 className="font-bold text-slate-900 mb-1">{title}</h4>
                <p className="text-sm text-slate-500 font-medium mb-3">{description}</p>
                <span className="px-3 py-1 bg-slate-100 text-slate-500 rounded-lg text-[10px] font-black uppercase tracking-widest">
                    {recommendation}
                </span>
            </div>

            <button className="mt-auto px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest group-hover:border-indigo-500 group-hover:text-indigo-600 transition-all shadow-sm flex items-center gap-2">
                <Upload className="w-4 h-4" /> Upload
            </button>

            <input
                ref={fileInputRef}
                type="file"
                accept={type === 'favicon' ? ".ico,.png,.svg" : "image/png,image/jpeg,image/svg+xml"}
                className="hidden"
                onChange={handleFileSelect}
            />
        </div>
    );
}
