import { useEffect } from 'react';
import { X, Download } from 'lucide-react';

interface ImageLightboxProps {
    imageUrl: string;
    title: string;
    onClose: () => void;
}

export function ImageLightbox({ imageUrl, title, onClose }: ImageLightboxProps) {
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={onClose}
        >
            <button
                className="absolute top-4 right-4 p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                onClick={onClose}
            >
                <X className="w-8 h-8" />
            </button>

            <img
                src={imageUrl}
                alt={title}
                className="max-w-full max-h-[90vh] object-contain shadow-2xl rounded-sm"
                onClick={(e) => e.stopPropagation()}
            />

            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white text-sm bg-black/50 px-4 py-2 rounded backdrop-blur-sm">
                {title}
            </div>
        </div>
    );
}
