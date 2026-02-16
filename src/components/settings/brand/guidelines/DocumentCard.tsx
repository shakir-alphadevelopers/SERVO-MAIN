import { useState } from 'react';
import { useBrandGuidelines, GuidelineDocument } from '@/hooks/useBrandGuidelines';
import { FileText, Image as ImageIcon, Download, Trash2, Eye } from 'lucide-react';
import { PDFViewerModal } from './PDFViewerModal';
import { ImageLightbox } from './ImageLightbox';
import { DeleteConfirmModal } from '@/components/settings/brand/DeleteConfirmModal';

// Button Helper
const Button = ({ children, onClick, variant = 'primary', size = 'default', className = '', ...props }: any) => {
    const base = "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";
    const variants: any = {
        primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
        outline: "border border-gray-200 bg-white hover:bg-gray-100 text-gray-900",
        destructive: "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200",
    };
    const sizes: any = {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        icon: "h-8 w-8",
    };
    return (
        <button
            onClick={onClick}
            className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
};

interface DocumentCardProps {
    document: GuidelineDocument;
    isImageThumbnail?: boolean;
}

export function DocumentCard({ document, isImageThumbnail = false }: DocumentCardProps) {
    const { deleteDocument, downloadDocument } = useBrandGuidelines();

    const [showPDFViewer, setShowPDFViewer] = useState(false);
    const [showImageLightbox, setShowImageLightbox] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    // Loose mime check, since sometimes mime type can be generic
    const isPDF = document.mime_type === 'application/pdf' || document.filename.endsWith('.pdf');
    const isImage = document.mime_type.startsWith('image/') || document.filename.match(/\.(jpg|jpeg|png)$/i);
    const canPreview = isPDF || isImage;

    const handlePreview = () => {
        if (isPDF) {
            setShowPDFViewer(true);
        } else if (isImage) {
            setShowImageLightbox(true);
        }
    };

    const handleDelete = async () => {
        await deleteDocument(document.id);
        setShowDeleteModal(false);
    };

    function formatFileSize(bytes: number): string {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function formatDate(isoString: string): string {
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }

    // --- Image Gallery Mode ---
    if (isImageThumbnail && isImage) {
        return (
            <>
                <div className="group relative break-inside-avoid">
                    <div
                        className="aspect-square rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700 cursor-pointer bg-gray-50 relative"
                        onClick={handlePreview}
                    >
                        <img
                            src={document.url}
                            alt={document.original_name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        {/* Overlay on hover */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <button
                                onClick={(e) => { e.stopPropagation(); handlePreview(); }}
                                className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm"
                                title="View"
                            >
                                <Eye className="w-5 h-5" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); downloadDocument(document.id, document.url); }}
                                className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm"
                                title="Download"
                            >
                                <Download className="w-5 h-5" />
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); setShowDeleteModal(true); }}
                                className="p-2 bg-red-500/80 hover:bg-red-600 rounded-full text-white backdrop-blur-sm"
                                title="Delete"
                            >
                                <Trash2 className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                    <p className="mt-2 text-xs text-gray-500 truncate text-center px-1">
                        {document.original_name}
                    </p>
                </div>

                {showImageLightbox && (
                    <ImageLightbox
                        imageUrl={document.url}
                        title={document.original_name}
                        onClose={() => setShowImageLightbox(false)}
                    />
                )}

                {showDeleteModal && (
                    <DeleteConfirmModal
                        onCancel={() => setShowDeleteModal(false)}
                        onConfirm={handleDelete}
                        title="Delete Image?"
                        message="Are you sure you want to delete this visual example?"
                    />
                )}
            </>
        );
    }

    // --- List/Card Mode (PDFs/Docs) ---
    return (
        <>
            <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:border-blue-300 dark:hover:border-blue-700 transition-colors bg-white dark:bg-gray-800 group relative">
                <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        {isPDF ? (
                            <FileText className="w-6 h-6 text-red-500" />
                        ) : isImage ? (
                            <ImageIcon className="w-6 h-6 text-blue-500" />
                        ) : (
                            <FileText className="w-6 h-6 text-gray-500" />
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <h5 className="font-medium text-gray-900 dark:text-gray-100 truncate" title={document.original_name}>
                            {document.original_name}
                        </h5>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                            <span>{formatFileSize(document.file_size)}</span>
                            <span>•</span>
                            <span>{formatDate(document.uploaded_at)}</span>
                        </div>
                    </div>
                </div>

                {/* Action Buttons Row */}
                <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-700/50">
                    {canPreview && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={handlePreview}
                            title="Preview"
                        >
                            <Eye className="w-3.5 h-3.5 mr-1.5" />
                            Preview
                        </Button>
                    )}

                    <Button
                        size="sm"
                        variant="outline"
                        onClick={() => downloadDocument(document.id, document.url)}
                        title="Download"
                    >
                        <Download className="w-3.5 h-3.5" />
                    </Button>

                    <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setShowDeleteModal(true)}
                        title="Delete"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                </div>
            </div>

            {showPDFViewer && (
                <PDFViewerModal
                    pdfUrl={document.url}
                    title={document.original_name}
                    onClose={() => setShowPDFViewer(false)}
                />
            )}

            {showImageLightbox && (
                <ImageLightbox
                    imageUrl={document.url}
                    title={document.original_name}
                    onClose={() => setShowImageLightbox(false)}
                />
            )}

            {showDeleteModal && (
                <DeleteConfirmModal
                    onCancel={() => setShowDeleteModal(false)}
                    onConfirm={handleDelete}
                    title="Delete Document?"
                    message={`Are you sure you want to delete "${document.original_name}"?`}
                />
            )}
        </>
    );
}
