import React from 'react';
import { LogoCard } from './LogoCard';

type LogoType = 'primary' | 'secondary' | 'favicon';

interface LogoGalleryProps {
    logos: {
        primary: string | null;
        secondary: string | null;
        favicon: string | null;
    };
    onUpload: (type: LogoType, file: File) => Promise<void>;
    onDelete: (type: LogoType) => Promise<void>;
    onDownload: (type: LogoType, url: string) => void;
    isLoading: boolean;
}

export function LogoGallery({
    logos,
    onUpload,
    onDelete,
    onDownload,
    isLoading
}: LogoGalleryProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <LogoCard
                type="primary"
                title="Primary Logo"
                description="Main brand logo used on light backgrounds."
                recommendation="Recommended: 500x500px PNG"
                logoUrl={logos.primary}
                onUpload={onUpload}
                onDelete={onDelete}
                onDownload={onDownload}
                isLoading={isLoading}
            />

            <LogoCard
                type="secondary"
                title="Secondary Logo"
                description="Alternative version for dark backgrounds."
                recommendation="Recommended: 500x500px PNG"
                logoUrl={logos.secondary}
                onUpload={onUpload}
                onDelete={onDelete}
                onDownload={onDownload}
                isLoading={isLoading}
            />

            <LogoCard
                type="favicon"
                title="Favicon"
                description="Browser tab icon."
                recommendation="Recommended: 512x512px ICO/PNG"
                logoUrl={logos.favicon}
                onUpload={onUpload}
                onDelete={onDelete}
                onDownload={onDownload}
                isLoading={isLoading}
            />
        </div>
    );
}
