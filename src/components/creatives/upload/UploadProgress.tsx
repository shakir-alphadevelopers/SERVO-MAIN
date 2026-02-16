import React from 'react';
import { Loader2 } from 'lucide-react';

interface UploadProgressProps {
    overall: number; // 0-100
    current: number; // Count of completed
    total: number; // Total count
}

export function UploadProgress({ overall, current, total }: UploadProgressProps) {
    return (
        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 relative overflow-hidden">
            {/* Background Progress Bar */}
            <div
                className="absolute left-0 top-0 bottom-0 bg-indigo-100/50 transition-all duration-500 ease-out"
                style={{ width: `${overall}%` }}
            />

            <div className="relative flex items-center justify-between z-10">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-white rounded-lg shadow-sm">
                        <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-indigo-900">Uploading Set...</h4>
                        <p className="text-xs font-medium text-indigo-600 mt-0.5">
                            {current} of {total} banners completed
                        </p>
                    </div>
                </div>

                <span className="text-2xl font-black text-indigo-900 tabular-nums">
                    {Math.round(overall)}%
                </span>
            </div>
        </div>
    );
}
