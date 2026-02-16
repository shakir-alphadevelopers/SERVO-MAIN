import { useEffect } from 'react';
import { X, Download } from 'lucide-react';

// Simple Button fallback 
const Button = ({ children, onClick, variant = 'primary', size = 'default', className = '' }: any) => {
    const base = "inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";
    const variants: any = {
        primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-sm",
        outline: "border border-gray-200 bg-white hover:bg-gray-100 text-gray-900",
        ghost: "hover:bg-gray-100 text-gray-700",
    };
    const sizes: any = {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
    };
    return (
        <button
            onClick={onClick}
            className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
        >
            {children}
        </button>
    );
};

interface PDFViewerModalProps {
    pdfUrl: string;
    title: string;
    onClose: () => void;
}

export function PDFViewerModal({ pdfUrl, title, onClose }: PDFViewerModalProps) {
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    const handleDownload = () => {
        const link = document.createElement('a');
        link.href = pdfUrl;
        link.download = title;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="fixed inset-0 bg-black/80 z-50 flex flex-col animate-in fade-in duration-200">
            {/* Header */}
            <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 truncate max-w-md">
                    {title}
                </h3>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDownload}
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                    </Button>

                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onClose}
                    >
                        <X className="w-4 h-4 mr-2" />
                        Close
                    </Button>
                </div>
            </div>

            {/* PDF Viewer - Native Embed */}
            <div className="flex-1 overflow-hidden bg-gray-100 flex items-center justify-center">
                <embed
                    src={pdfUrl}
                    type="application/pdf"
                    className="w-full h-full"
                />
            </div>
        </div>
    );
}
