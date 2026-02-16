
import React from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Calendar } from 'lucide-react';
import { MiniChart } from './MiniChart';
import { ActionChartData } from '../../../../types';

interface MetricsEvidenceProps {
    evidence: {
        primary_metric: {
            name: string;
            value: number;
            benchmark?: number;
            unit: string;
            trend: 'up' | 'down' | 'flat';
            trend_percent?: number;
        };
        supporting_metrics?: Array<{
            name: string;
            value: number;
            benchmark?: number;
            unit: string;
        }>;
        time_period: string;
        data_points?: number;
    };
    chartData?: ActionChartData;
}

export const MetricsEvidence: React.FC<MetricsEvidenceProps> = ({
    evidence,
    chartData
}) => {
    const { primary_metric, supporting_metrics, time_period, data_points } = evidence;

    // Helper for trend icon
    const TrendIcon = ({ trend }: { trend: 'up' | 'down' | 'flat' }) => {
        switch (trend) {
            case 'up': return <ArrowUp className="w-3 h-3" />;
            case 'down': return <ArrowDown className="w-3 h-3" />;
            default: return <ArrowRight className="w-3 h-3" />;
        }
    };

    // Helper for trend color
    const getTrendColor = (trend: string, metricName: string) => {
        // Basic logic: Higher is good for ROAS/CTR, Bad for CPA/CPC
        // TODO: refined logic based on metric type via props or simple heuristic
        // For now, simple color mapping based on 'up'/'down' isn't enough (up CPA is bad).
        // Let's assume the AI/Backend sets the trend *color intent* or we infer it.
        // Since we don't have intent, we'll just color neutral or use Phase 2 logic if added.
        // For now: Green/Red hardcoding is risky. Use Text-Gray for neutral or specific overrides.

        const lowerIsBetter = ['cpa', 'cpc', 'cost', 'cpp'].includes(metricName.toLowerCase());
        const higherIsBetter = ['roas', 'ctr', 'conversions', 'clicks'].includes(metricName.toLowerCase());

        if (trend === 'flat') return 'text-gray-500';

        if (higherIsBetter) {
            return trend === 'up' ? 'text-green-600' : 'text-red-600';
        }
        if (lowerIsBetter) {
            return trend === 'up' ? 'text-red-600' : 'text-green-600';
        }

        return 'text-blue-600'; // Neutral/Info
    };

    const primaryColor = getTrendColor(primary_metric.trend, primary_metric.name);

    return (
        <div className="bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm mt-3">
            {/* Header / Title */}
            <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 flex justify-between items-center">
                <span>📊 REAL DATA EVIDENCE</span>
                {data_points && <span className="font-normal text-[10px] text-gray-400">{data_points} data points</span>}
            </div>

            {/* Chart Section */}
            {chartData && (
                <div className="px-3 pt-3 pb-1 border-b border-gray-50">
                    <MiniChart data={chartData} height={50} />
                </div>
            )}

            {/* Primary Metric Hero */}
            <div className="px-4 py-3 flex items-center justify-between">
                <div>
                    <div className="text-sm font-medium text-gray-500">{primary_metric.name}</div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-gray-900">
                            {primary_metric.value}{primary_metric.unit}
                        </span>
                        {primary_metric.benchmark && (
                            <span className="text-xs text-gray-400">
                                vs {primary_metric.benchmark}{primary_metric.unit} avg
                            </span>
                        )}
                    </div>
                </div>

                {/* Trend Pill */}
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-opacity-10 ${primaryColor.replace('text-', 'bg-')} ${primaryColor}`}>
                    <TrendIcon trend={primary_metric.trend} />
                    {primary_metric.trend_percent ? `${Math.abs(primary_metric.trend_percent)}%` : ''}
                </div>
            </div>

            {/* Supporting Metrics */}
            {supporting_metrics && supporting_metrics.length > 0 && (
                <div className="border-t border-gray-100 divide-y divide-gray-50">
                    {supporting_metrics.map((metric, idx) => (
                        <div key={idx} className="px-4 py-2 flex items-center justify-between text-sm">
                            <span className="text-gray-600 font-medium w-16">{metric.name}</span>
                            <div className="flex items-center gap-3">
                                <span className="font-semibold text-gray-800">
                                    {metric.value}{metric.unit}
                                </span>
                                {metric.benchmark && (
                                    <span className="text-xs text-gray-400">
                                        (vs {metric.benchmark}{metric.unit})
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Footer */}
            <div className="px-3 py-1.5 bg-gray-50 border-t border-gray-100 flex items-center gap-1.5 text-[10px] text-gray-400">
                <Calendar className="w-3 h-3" />
                <span>{time_period}</span>
            </div>
        </div>
    );
};
