import React from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { MagneticCard } from '@/components/shared/ui/MagneticComponents';
import { AnimatedSparkline } from '@/components/shared/charts/AnimatedSparkline';
import { motion } from 'framer-motion';

interface Metric {
    label: string;
    value: string | number;
    trend?: number;
    unit?: string;
    icon?: string;
}

interface KeyMetricsProps {
    metrics: Metric[];
    language: 'ENG' | 'LV';
}

export const KeyMetrics: React.FC<KeyMetricsProps> = ({ metrics, language }) => {
    const isLV = language === 'LV';

    // Ensure we show exactly 6 metrics (take first 6 or pad with placeholders)
    const displayMetrics = metrics.slice(0, 6);
    while (displayMetrics.length < 6) {
        displayMetrics.push({
            label: isLV ? 'Nav Datu' : 'No Data',
            value: '-',
            unit: ''
        });
    }

    const getTrendColor = (trend?: number) => {
        if (!trend) return 'text-slate-400';
        if (trend > 0) return 'text-emerald-600';
        if (trend < 0) return 'text-rose-600';
        return 'text-slate-400';
    };

    const getTrendIcon = (trend?: number) => {
        if (!trend) return <Minus className="w-3 h-3" />;
        if (trend > 0) return <TrendingUp className="w-3 h-3" />;
        if (trend < 0) return <TrendingDown className="w-3 h-3" />;
        return <Minus className="w-3 h-3" />;
    };

    // Generate sparkline data for each metric
    const getSparklineData = (metric: Metric) => {
        if (!metric.trend) return [];
        const baseValue = typeof metric.value === 'number' ? metric.value : 100;
        return [
            { value: baseValue - Math.abs(metric.trend) * 10 },
            { value: baseValue - Math.abs(metric.trend) * 5 },
            { value: baseValue }
        ];
    };

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {displayMetrics.map((metric, index) => (
                <MagneticCard key={index} tiltStrength={12} className="h-full">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                            duration: 0.5,
                            delay: index * 0.1,
                            ease: [0.4, 0, 0.2, 1]
                        }}
                        className="group relative p-5 liquid-glass-premium h-full hover-shine"
                    >
                        {/* Icon/Emoji */}
                        {metric.icon && (
                            <div className="absolute top-3 right-3 text-2xl opacity-20 group-hover:opacity-40 transition-opacity">
                                {metric.icon}
                            </div>
                        )}

                        {/* Label */}
                        <div className="mb-3">
                            <p className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                {metric.label}
                            </p>
                        </div>

                        {/* Value */}
                        <div className="mb-2">
                            <div className="flex items-baseline gap-1">
                                <span className="text-3xl font-black text-slate-900 tracking-tight">
                                    {typeof metric.value === 'number' ? metric.value.toLocaleString() : metric.value}
                                </span>
                                {metric.unit && (
                                    <span className="text-sm font-bold text-slate-500">
                                        {metric.unit}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Sparkline */}
                        {getSparklineData(metric).length > 0 && (
                            <div className="mt-2 h-8">
                                <AnimatedSparkline
                                    data={getSparklineData(metric)}
                                    color={metric.trend && metric.trend > 0 ? '#10b981' : '#ef4444'}
                                    height={32}
                                    showTrend={false}
                                />
                            </div>
                        )}

                        {/* Trend */}
                        {metric.trend !== undefined && (
                            <div className={`flex items-center gap-1 text-xs font-bold ${getTrendColor(metric.trend)}`}>
                                {getTrendIcon(metric.trend)}
                                <span>
                                    {metric.trend > 0 ? '+' : ''}{metric.trend}%
                                </span>
                            </div>
                        )}

                        {/* Hover Effect Bar */}
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-b-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                    </motion.div>
                </MagneticCard>
            ))}
        </div>
    );
};
