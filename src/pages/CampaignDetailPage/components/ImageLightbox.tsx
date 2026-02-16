import React, { useEffect } from 'react';
import { CampaignFile } from '@/types/campaign';

interface Props {
    images: CampaignFile[];
    currentIndex: number;
    onClose: () => void;
    onNavigate: (index: number) => void;
}

export default function ImageLightbox({ images, currentIndex, onClose, onNavigate }: Props) {
    if (!images || images.length === 0) return null;

    const currentImage = images[currentIndex];
    const canGoPrev = currentIndex > 0;
    const canGoNext = currentIndex < images.length - 1;

    useEffect(() => {
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowLeft' && canGoPrev) onNavigate(currentIndex - 1);
            if (e.key === 'ArrowRight' && canGoNext) onNavigate(currentIndex + 1);
        }

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [currentIndex, canGoPrev, canGoNext, onClose, onNavigate]);

    return (
        <div
            className="lightbox-overlay"
            onClick={onClose}
        >
            <button
                className="close-btn"
                onClick={onClose}
                aria-label="Close"
            >
                ×
            </button>

            <div className="counter">
                {currentIndex + 1} / {images.length}
            </div>

            <img
                src={currentImage.url}
                alt={currentImage.name}
                onClick={(e) => e.stopPropagation()}
            />

            {canGoPrev && (
                <button
                    className="nav-btn prev-btn"
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(currentIndex - 1);
                    }}
                    aria-label="Previous image"
                >
                    ←
                </button>
            )}

            {canGoNext && (
                <button
                    className="nav-btn next-btn"
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(currentIndex + 1);
                    }}
                    aria-label="Next image"
                >
                    →
                </button>
            )}

            <div className="image-info">
                {currentImage.name} • {(currentImage.size / (1024 * 1024)).toFixed(1)} MB
            </div>
        </div>
    );
}
