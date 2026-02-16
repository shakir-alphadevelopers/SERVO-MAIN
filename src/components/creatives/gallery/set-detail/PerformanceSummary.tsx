import React from 'react';
import { StatusBadge } from '@/components/creatives/dna/performance/StatusBadge';
import { Eye, MousePointer, TrendingUp, Target } from 'lucide-react';
import { AggregatePerformance } from '@/hooks/useSetPerformance';

interface PerformanceSummaryProps {
    performance: AggregatePerformance;
}

export function PerformanceSummary({ performance }: PerformanceSummaryProps) {
    if (performance.overallStatus === 'no_data') {
        return (
            <div className="bg-white border rounded-lg p-8 text-center">
                <div className="text-gray-400 mb-4 flex justify-center">
                    <TrendingUp className="w-16 h-16" />
                </div>
                <p className="text-lg font-medium text-gray-700">
                    No Performance Data Yet
                </p>
                <p className="text-sm text-gray-500 mt-2">
                    Update performance for individual banners to see analytics
                </p>
            </div>
        );
    }

    return (
        <div className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">Performance Summary</h2>
                <StatusBadge status={performance.overallStatus} size="lg" />
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <MetricCard
                    icon={<Eye className="w-6 h-6 text-blue-500" />}
                    label="Total Impressions"
                    value={performance.totalImpressions.toLocaleString()}
                />

                <MetricCard
                    icon={<MousePointer className="w-6 h-6 text-purple-500" />}
                    label="Total Clicks"
                    value={performance.totalClicks.toLocaleString()}
                />

                <MetricCard
                    icon={<TrendingUp className="w-6 h-6 text-green-500" />}
                    label="Average CTR"
                    value={`${(performance.avgCTR * 100).toFixed(2)}%`}
                    highlight
                />

                <MetricCard
                    icon={<Target className="w-6 h-6 text-orange-500" />}
                    label="Total Conversions"
                    value={performance.totalConversions.toString()}
                />
            </div>
        </div>
    );
}

// Helper component
function MetricCard({
    icon,
    label,
    value,
    highlight = false
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <div className={`
      border rounded-lg p-4
      ${highlight ? 'bg-blue-50 border-blue-200' : 'bg-white'}
    `}>
            <div className="flex items-center gap-3 mb-3">
                {icon}
                <p className="text-sm font-medium text-gray-600">{label}</p>
            </div>
            <p className={`
        text-3xl font-bold
        ${highlight ? 'text-blue-600' : 'text-gray-900'}
      `}>
                {value}
            </p>
        </div>
    );
}
