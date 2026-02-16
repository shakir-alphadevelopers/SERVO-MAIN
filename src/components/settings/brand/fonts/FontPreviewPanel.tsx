import { useState } from 'react';
import { useBrandFonts } from '@/hooks/useBrandFonts';

// Simple lightweight Textarea if needed
const Textarea = ({ className, ...props }: any) => (
    <textarea
        className={`flex min-h-[80px] w-full rounded-md border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 ${className}`}
        {...props}
    />
);

export function FontPreviewPanel({ workspaceId }: { workspaceId: string }) {
    const { activeFonts } = useBrandFonts(workspaceId);

    const [previewText, setPreviewText] = useState(
        'The quick brown fox jumps over the lazy dog.'
    );

    return (
        <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-6 bg-gray-50 dark:bg-gray-900/50">
            <div className="mb-4">
                <label className="text-sm font-semibold text-gray-900 dark:text-gray-100 block mb-2">
                    Live Preview
                </label>
                <Textarea
                    value={previewText}
                    onChange={(e: any) => setPreviewText(e.target.value)}
                    placeholder="Type to preview fonts..."
                    className="mb-6 text-base bg-white dark:bg-gray-800"
                />
            </div>

            <div className="space-y-8">
                {/* Primary/Heading Preview */}
                <div>
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Heading Style</span>
                        <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded font-mono">
                            {activeFonts.heading}
                        </span>
                    </div>

                    <div
                        className="p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700/50 shadow-sm"
                        style={{ fontFamily: activeFonts.heading }}
                    >
                        <p className="text-4xl font-bold text-gray-900 dark:text-white break-words leading-tight">
                            {previewText}
                        </p>
                    </div>
                </div>

                {/* Secondary/Body Preview */}
                <div>
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Body Style</span>
                        <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded font-mono">
                            {activeFonts.body}
                        </span>
                    </div>

                    <div
                        className="p-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-100 dark:border-gray-700/50 shadow-sm"
                        style={{ fontFamily: activeFonts.body }}
                    >
                        <p className="text-lg text-gray-700 dark:text-gray-300 break-words leading-relaxed">
                            {previewText}
                        </p>
                        <p className="text-sm text-gray-500 mt-4">
                            Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
