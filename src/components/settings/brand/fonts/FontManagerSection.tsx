import React from 'react';
import { FontUploaderCard } from './FontUploaderCard';
import { FontPreviewPanel } from './FontPreviewPanel';
import { UploadCloud } from 'lucide-react';

export function FontManagerSection({ workspaceId }: { workspaceId: string }) {
    return (
        <div className="space-y-6">
            <div className="flex items-start gap-4">
                <div className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                    <UploadCloud className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Custom Fonts</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Upload your own font files (.woff2, .ttf, .otf) to override the standard selection.
                        Custom fonts take priority over standard Google fonts.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <FontUploaderCard type="primary" workspaceId={workspaceId} />
                <FontUploaderCard type="secondary" workspaceId={workspaceId} />
            </div>

            <FontPreviewPanel workspaceId={workspaceId} />
        </div>
    );
}
