import { useState, useRef } from 'react';
import { useBrandGuidelines, DocumentCategory } from '@/hooks/useBrandGuidelines';
import { Upload, FileText, Loader2, Image as ImageIcon } from 'lucide-react';

export function DocumentUploader() {
    const { uploadDocument, isUploading, uploadProgress } = useBrandGuidelines();

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragActive, setIsDragActive] = useState(false);

    const handleDragEnter = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(true);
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

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);

        const files = Array.from(e.dataTransfer.files);
        await handleFiles(files);
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        await handleFiles(files);

        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleFiles = async (files: File[]) => {
        // Process sequentially to avoid state clashing mostly in hook
        for (const file of files) {
            await uploadDocument(file); // Let hook handle categorization
        }
    };

    return (
        <div
            className={`
        border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 relative overflow-hidden
        ${isDragActive ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.01]' : 'border-gray-300 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30'}
        ${isUploading ? 'pointer-events-none' : 'hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer hover:bg-white dark:hover:bg-gray-800'}
      `}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isUploading && fileInputRef.current?.click()}
        >
            {isUploading ? (
                <div className="space-y-4 py-4 animate-in fade-in">
                    <Loader2 className="w-12 h-12 mx-auto text-blue-500 animate-spin" />
                    <div className="space-y-1">
                        <p className="text-lg font-medium text-gray-900 dark:text-gray-100">Uploading...</p>
                        <p className="text-sm text-gray-500">{uploadProgress}%</p>
                    </div>
                    <div className="w-64 max-w-full mx-auto h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-blue-500 transition-all duration-300 rounded-full"
                            style={{ width: `${uploadProgress}%` }}
                        />
                    </div>
                </div>
            ) : (
                <div className="space-y-5 py-2">
                    <div className="flex justify-center gap-4 text-gray-300 dark:text-gray-600">
                        <FileText className="w-12 h-12" />
                        <ImageIcon className="w-12 h-12" />
                    </div>

                    <div>
                        <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">
                            {isDragActive ? 'Drop files here' : 'Click or Drag to Upload Documents'}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 max-w-md mx-auto leading-relaxed">
                            Upload <strong>PDFs</strong> for Brand Guidelines, Tone of Voice, and Messaging.
                            Upload <strong>Images</strong> (JPG, PNG) for Visual Examples.
                        </p>
                        <p className="text-xs text-gray-400 mt-4 font-mono">
                            Auto-categorized by filename • Max 10MB
                        </p>
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".pdf,.md,.jpg,.jpeg,.png"
                        className="hidden"
                        onChange={handleFileSelect}
                    />
                </div>
            )}
        </div>
    );
}
