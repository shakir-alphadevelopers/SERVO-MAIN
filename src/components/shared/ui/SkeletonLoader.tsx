// src/components/shared/ui/SkeletonLoader.tsx
// Modern skeleton loading components for improved UX

import React from "react";

interface SkeletonProps {
    className?: string;
    animate?: boolean;
    style?: React.CSSProperties;
}

/**
 * Base skeleton element with shimmer animation
 */
export const Skeleton: React.FC<SkeletonProps> = ({
    className = "",
    animate = true,
    style
}) => (
    <div
        className={`
      bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 
      rounded-lg 
      ${animate ? "animate-pulse" : ""}
      ${className}
    `}
        style={style}
    />
);

/**
 * Skeleton for text lines
 */
export const SkeletonText: React.FC<{
    lines?: number;
    className?: string;
    lastLineWidth?: string;
}> = ({
    lines = 3,
    className = "",
    lastLineWidth = "60%"
}) => (
        <div className={`space-y-3 ${className}`}>
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton
                    key={i}
                    className="h-4"
                    style={{
                        width: i === lines - 1 ? lastLineWidth : "100%"
                    } as React.CSSProperties}
                />
            ))}
        </div>
    );

/**
 * Skeleton for metric cards
 */
export const SkeletonMetricCard: React.FC<{ className?: string }> = ({
    className = ""
}) => (
    <div className={`bg-white rounded-2xl p-6 shadow-sm ${className}`}>
        <div className="flex items-center justify-between mb-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <Skeleton className="h-8 w-32 mb-2" />
        <Skeleton className="h-3 w-16" />
    </div>
);

/**
 * Skeleton for insight cards (3x3 grid)
 */
export const SkeletonInsightCard: React.FC<{ className?: string }> = ({
    className = ""
}) => (
    <div className={`bg-white rounded-2xl p-6 shadow-sm ${className}`}>
        <div className="flex items-center gap-3 mb-4">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1">
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
            </div>
        </div>
        <Skeleton className="h-24 w-full rounded-lg mb-4" />
        <div className="flex gap-2">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
        </div>
    </div>
);

/**
 * Skeleton for the overall score component
 */
export const SkeletonOverallScore: React.FC<{ className?: string }> = ({
    className = ""
}) => (
    <div className={`bg-white rounded-3xl p-8 shadow-lg ${className}`}>
        <div className="flex items-center justify-center mb-6">
            <Skeleton className="h-32 w-32 rounded-full" />
        </div>
        <Skeleton className="h-6 w-48 mx-auto mb-4" />
        <SkeletonText lines={2} className="max-w-md mx-auto" />
    </div>
);

/**
 * Full analysis results skeleton
 */
export const SkeletonAnalysisResults: React.FC<{ language?: "LV" | "ENG" }> = ({
    language = "ENG"
}) => {
    const isLV = language === "LV";

    return (
        <div className="space-y-12 animate-in fade-in duration-500">
            {/* Header */}
            <div className="text-center">
                <Skeleton className="h-8 w-64 mx-auto mb-2" />
                <Skeleton className="h-4 w-48 mx-auto" />
            </div>

            {/* Overall Score */}
            <SkeletonOverallScore />

            {/* Key Metrics */}
            <div>
                <Skeleton className="h-6 w-32 mb-6" />
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <SkeletonMetricCard key={i} />
                    ))}
                </div>
            </div>

            {/* Deep Insights */}
            <div>
                <Skeleton className="h-6 w-40 mb-6" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 9 }).map((_, i) => (
                        <SkeletonInsightCard key={i} />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Skeleton;
