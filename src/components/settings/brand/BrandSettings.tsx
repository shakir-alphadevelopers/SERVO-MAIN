import React, { useState } from 'react';
import { LogoSection } from './LogoSection';
import { ColorPalette } from './ColorPalette';
import { FontSelector } from './FontSelector';
import { useWorkspace } from '@/hooks/useWorkspace';
import { Loader2 } from 'lucide-react';
import { FontManagerSection } from './fonts/FontManagerSection';
import { GuidelinesSection } from './guidelines/GuidelinesSection';
import { VersionHistoryTab } from './version_history/VersionHistoryTab';

export const BrandSettings: React.FC = () => {
    const { workspaceId, isLoading } = useWorkspace();
    const [activeTab, setActiveTab] = useState<'assets' | 'history'>('assets');

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-12">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!workspaceId) {
        return (
            <div className="p-6 text-center text-gray-500">
                Unable to load workspace settings.
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-5xl mx-auto pb-12">
            <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Brand Assets</h2>
                <p className="text-gray-500 dark:text-gray-400 mt-1">
                    Manage your brand logos, colors, and typography to ensure consistency across all generated creatives.
                </p>
            </div>

            {/* Tabs Navigation */}
            <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800/50 rounded-lg w-fit">
                <button
                    onClick={() => setActiveTab('assets')}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'assets'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200'
                        }`}
                >
                    Current Assets
                </button>
                <button
                    onClick={() => setActiveTab('history')}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'history'
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                        : 'text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200'
                        }`}
                >
                    Version History
                </button>
            </div>

            {activeTab === 'assets' ? (
                <div className="space-y-12 animate-in fade-in duration-300">
                    <LogoSection />

                    <ColorPalette workspaceId={workspaceId} />

                    <div className="pt-8 border-t border-gray-200 dark:border-gray-800 space-y-8">
                        <div className="flex items-center gap-3 mb-6">
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Typography</h3>
                        </div>

                        {/* Phase 2: Standard Google Fonts */}
                        <FontSelector workspaceId={workspaceId} />

                        {/* Visual Divider */}
                        <div className="relative py-4">
                            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                                <div className="w-full border-t border-gray-200 dark:border-gray-800"></div>
                            </div>
                            <div className="relative flex justify-center">
                                <span className="bg-white dark:bg-gray-900 px-3 text-sm text-gray-500 font-medium">OR</span>
                            </div>
                        </div>

                        {/* Phase 3: Custom Fonts */}
                        <FontManagerSection workspaceId={workspaceId} />

                        {/* Visual Divider */}
                        <div className="relative py-4">
                            <div className="absolute inset-0 flex items-center" aria-hidden="true">
                                <div className="w-full border-t border-gray-200 dark:border-gray-800"></div>
                            </div>
                        </div>

                        {/* Phase 4: Brand Guidelines */}
                        <GuidelinesSection />
                    </div>
                </div>
            ) : (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                    <VersionHistoryTab workspaceId={workspaceId} />
                </div>
            )}
        </div>
    );
};
