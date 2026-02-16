import { useRef, useState } from 'react';
import { useBrandFonts, FontType } from '@/hooks/useBrandFonts';
import { useWorkspace } from '@/hooks/useWorkspace'; // Needed to get workspaceId for the hook if not passed
import { Upload, RefreshCw, Trash2, Download, FileType, Loader2, XCircle, Check } from 'lucide-react';
// import { Button } from '@/components/ui/button'; // Assuming standard Shadcn button or generic HTML button if missing

// Fallback Button component if not available, simply styled
const Button = ({ children, onClick, variant = 'primary', size = 'default', disabled, className = '' }: any) => {
    const base = "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";
    const variants: any = {
        primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
        outline: "border border-gray-200 bg-white hover:bg-gray-100 text-gray-900 border-gray-200",
        destructive: "bg-red-500 text-white hover:bg-red-600 shadow-sm",
    };
    const sizes: any = {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
    };
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
        >
            {children}
        </button>
    );
};

// Simple Modal for deletion since we might not have a global one ready to import easily
const DeleteConfirmModal = ({ title, message, onConfirm, onCancel }: any) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
            <p className="text-gray-500 mb-6">{message}</p>
            <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={onCancel}>Cancel</Button>
                <Button variant="destructive" onClick={onConfirm}>Delete</Button>
            </div>
        </div>
    </div>
);

interface FontUploaderCardProps {
    type: FontType;
    workspaceId: string;
}

export function FontUploaderCard({ type, workspaceId }: FontUploaderCardProps) {
    const {
        customFonts,
        uploadingType,
        uploadProgress,
        uploadCustomFont,
        deleteCustomFont,
        downloadCustomFont
    } = useBrandFonts(workspaceId);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);

    const font = customFonts[type];
    const isCurrentlyUploading = uploadingType === type;

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploadError(null);

        try {
            await uploadCustomFont(type, file);
        } catch (err: any) {
            setUploadError(err.message || 'Upload failed');
        }

        // Reset input
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleDelete = async () => {
        try {
            await deleteCustomFont(type);
            setShowDeleteModal(false);
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };

    const handleRetry = () => {
        setUploadError(null);
        fileInputRef.current?.click();
    };

    const title = type === 'primary' ? 'Primary Font' : 'Secondary Font';
    const description = type === 'primary' ? 'Overrides Heading Font' : 'Overrides Body Font';

    function formatFileSize(bytes: number): string {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    // STATE 1: Empty State
    if (!font && !isCurrentlyUploading && !uploadError) {
        return (
            <div className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg p-6 text-center hover:border-blue-400 dark:hover:border-blue-500 transition-colors bg-white dark:bg-gray-800/50">
                <div className="flex flex-col items-center space-y-4">
                    <FileType className="w-12 h-12 text-gray-400" />

                    <div>
                        <h4 className="font-semibold text-gray-900 dark:text-gray-100">{title}</h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{description}</p>
                        <p className="text-xs text-gray-400 mt-2">
                            .woff2, .ttf, .otf • Max 2MB
                        </p>
                    </div>

                    <Button onClick={() => fileInputRef.current?.click()}>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Font
                    </Button>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".woff2,.ttf,.otf"
                        className="hidden"
                        onChange={handleFileSelect}
                    />
                </div>
            </div>
        );
    }

    // STATE 2: Uploading State
    if (isCurrentlyUploading) {
        return (
            <div className="border-2 border-blue-500 rounded-lg p-6 bg-blue-50 dark:bg-blue-900/10">
                <div className="flex flex-col items-center space-y-4">
                    <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />

                    <div className="text-center w-full">
                        <p className="font-medium text-gray-900 dark:text-gray-100">Uploading...</p>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{uploadProgress}%</p>
                    </div>

                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                        />
                    </div>
                </div>
            </div>
        );
    }

    // STATE 3: Error State
    if (uploadError) {
        return (
            <div className="border-2 border-red-300 rounded-lg p-6 bg-red-50 dark:bg-red-900/10">
                <div className="flex flex-col items-center space-y-4">
                    <XCircle className="w-12 h-12 text-red-500" />

                    <div className="text-center">
                        <h4 className="font-semibold text-red-900 dark:text-red-100">Upload Failed</h4>
                        <p className="text-sm text-red-600 dark:text-red-300 mt-1">{uploadError}</p>
                    </div>

                    <Button variant="outline" onClick={handleRetry}>
                        Try Again
                    </Button>
                </div>
            </div>
        );
    }

    // STATE 4: Uploaded State (Success)
    if (font) {
        return (
            <div className="border-2 border-green-500/20 rounded-lg p-6 bg-green-50/10 hover:border-green-500/40 transition-colors group relative overflow-hidden">
                <div className="flex flex-col space-y-4">
                    {/* Font Info */}
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                                {title}
                                <Check className="w-4 h-4 text-green-500" />
                            </h4>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 break-all">{font.name}</p>
                            <p className="text-xs text-gray-400 mt-1">
                                {formatFileSize(font.fileSize)}
                            </p>
                        </div>
                    </div>

                    {/* Minimal Preview of the Font Itself */}
                    <div
                        className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700"
                        style={{ fontFamily: `'${font.name}'` }}
                        title={`Preview of ${font.name}`}
                    >
                        <p className="text-2xl truncate">Ag</p>
                    </div>

                    {/* Actions (always visible on mobile, group-hover on desktop) */}
                    <div className="flex gap-2 pt-2">
                        {/* Using full logic for buttons since we want them visible always or on hover. 
                 Let's make them always visible for better UX or opacity transition.
             */}
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex-1"
                        >
                            <RefreshCw className="w-3 h-3 mr-1" />
                            Replace
                        </Button>

                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => downloadCustomFont(type)}
                            className="flex-1"
                        >
                            <Download className="w-3 h-3 mr-1" />
                            Download
                        </Button>

                        <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setShowDeleteModal(true)}
                            className="px-2"
                        >
                            <Trash2 className="w-3 h-3" />
                        </Button>
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".woff2,.ttf,.otf"
                        className="hidden"
                        onChange={handleFileSelect}
                    />
                </div>

                {showDeleteModal && (
                    <DeleteConfirmModal
                        title={`Delete ${title}?`}
                        message={`Are you sure you want to delete the ${title.toLowerCase()}? This will revert to the standard Google Font selection.`}
                        onConfirm={handleDelete}
                        onCancel={() => setShowDeleteModal(false)}
                    />
                )}
            </div>
        );
    }

    return null;
}
