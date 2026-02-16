import React, { Component, ErrorInfo, ReactNode } from 'react';
import { useBrandLogos } from '@/hooks/useBrandLogos';
import { LogoGallery } from './LogoGallery';
import { AlertCircle, Loader2 } from 'lucide-react';

// Simple Error Boundary for this section
class LogoSectionErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
    constructor(props: { children: ReactNode }) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(_: Error) {
        return { hasError: true };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("LogoSection Error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="p-6 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3 text-rose-600">
                    <AlertCircle className="w-5 h-5" />
                    <span className="text-sm font-medium">Failed to load brand logos. Please refresh the page.</span>
                </div>
            );
        }

        return this.props.children;
    }
}

function LogoSectionContent() {
    const {
        logos,
        isLoading,
        error,
        uploadLogo,
        deleteLogo,
        downloadLogo
    } = useBrandLogos();

    // Initial loading state on mount
    if (isLoading && !logos.primary && !logos.secondary && !logos.favicon && !error) {
        // Optional: Show skeleton or spinner if strictly loading everything first time
        // But `useBrandLogos` sets isLoading=false quickly if errors occur
    }

    return (
        <div className="logo-section animate-in fade-in duration-500">
            <div className="mb-8">
                <h3 className="text-xl font-black text-slate-900">Brand Logos</h3>
                <p className="text-sm text-slate-500 font-medium mt-1">
                    Upload your workspace brand logos to be used in creatives and reports.
                </p>
            </div>

            {error && (
                <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3 text-rose-600">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-xs font-bold">{error}</span>
                </div>
            )}

            <LogoGallery
                logos={logos}
                onUpload={uploadLogo}
                onDelete={deleteLogo}
                onDownload={downloadLogo}
                isLoading={isLoading}
            />
        </div>
    );
}

export function LogoSection() {
    return (
        <LogoSectionErrorBoundary>
            <LogoSectionContent />
        </LogoSectionErrorBoundary>
    );
}
