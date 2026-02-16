// src/components/features/meta/ActionCenter/SkeletonLoader.tsx
// Shimmer loading animation for ActionCards

import React from 'react';

interface SkeletonLoaderProps {
    count?: number;
}

export function SkeletonLoader({ count = 3 }: SkeletonLoaderProps) {
    return (
        <div className="space-y-3">
            {Array.from({ length: count }).map((_, i) => (
                <div
                    key={i}
                    className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse"
                >
                    {/* Header row */}
                    <div className="flex items-start gap-3">
                        {/* Checkbox skeleton */}
                        <div className="w-5 h-5 bg-slate-200 rounded" />

                        {/* Severity dot */}
                        <div className="w-2.5 h-2.5 bg-slate-200 rounded-full mt-1" />

                        {/* Content */}
                        <div className="flex-1 space-y-2">
                            {/* Title */}
                            <div className="h-4 bg-slate-200 rounded w-3/4" />

                            {/* Subtitle */}
                            <div className="h-3 bg-slate-200 rounded w-1/2" />

                            {/* Impact row */}
                            <div className="flex gap-4 mt-3">
                                <div className="h-3 bg-slate-200 rounded w-24" />
                                <div className="h-3 bg-slate-200 rounded w-20" />
                            </div>

                            {/* Confidence bar */}
                            <div className="h-1 bg-slate-200 rounded-full w-full mt-2" />

                            {/* Expand button */}
                            <div className="h-3 bg-slate-200 rounded w-40 mt-2" />
                        </div>
                    </div>
                </div>
            ))}

            <style>{`
                @keyframes shimmer {
                    0% { background-position: -200% 0; }
                    100% { background-position: 200% 0; }
                }
                
                .animate-pulse > div {
                    background: linear-gradient(
                        90deg,
                        #f1f5f9 25%,
                        #e2e8f0 50%,
                        #f1f5f9 75%
                    );
                    background-size: 200% 100%;
                    animation: shimmer 1.5s infinite;
                }
            `}</style>
        </div>
    );
}

export default SkeletonLoader;
