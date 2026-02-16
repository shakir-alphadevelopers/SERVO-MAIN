import React from 'react';
import { ResponsiveContainer, BarChart, Bar, Tooltip, Cell, PieChart, Pie } from 'recharts';
import { TrendingUp, ShieldAlert, Zap, ArrowRight, Lightbulb } from 'lucide-react'; // Lightbulb added
import { DeepInsight } from '@/types';
import "@/styles/liquid-glass.css";

interface DeepInsightCardProps {
    insight: DeepInsight;
    index: number;
}

export const DeepInsightCard: React.FC<DeepInsightCardProps> = ({ insight }) => {
    // Determine style based on insight type
    // DeepInsight uses 'DRIVER' | 'RISK' | 'OPPORTUNITY'
    const styleConfig = {
        'DRIVER': {
            icon: TrendingUp,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
            border: 'border-emerald-100',
            fill: '#059669',
            label: 'Performance Driver'
        },
        'RISK': {
            icon: ShieldAlert,
            color: 'text-amber-600',
            bg: 'bg-amber-50',
            border: 'border-amber-100',
            fill: '#d97706',
            label: 'Watch-out'
        },
        'OPPORTUNITY': {
            icon: Zap, // Or Lightbulb
            color: 'text-indigo-600',
            bg: 'bg-indigo-50',
            border: 'border-indigo-100',
            fill: '#4f46e5',
            label: 'Strategic Opportunity'
        }
    }[insight.insightType] || {
        icon: Zap,
        color: 'text-slate-600',
        bg: 'bg-slate-50',
        border: 'border-slate-100',
        fill: '#64748b',
        label: 'Insight'
    };

    const Icon = styleConfig.icon;

    // Chart Renderer
    const renderChart = () => {
        // Use chartData if available
        if (!insight.chartData || insight.chartData.length === 0) return null;

        // DeepInsight uses 'bar' | 'line' | 'pie'
        const isPie = insight.chartType === 'pie';
        const data = insight.chartData;

        return (
            <div className="h-32 w-full mt-4 relative">
                <ResponsiveContainer width="100%" height="100%">
                    {isPie ? (
                        <PieChart>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius={25}
                                outerRadius={40}
                                paddingAngle={2}
                                dataKey="value"
                            >
                                {data.map((entry: any, index: number) => (
                                    <Cell key={`cell-${index}`} fill={entry.color || styleConfig.fill} />
                                ))}
                            </Pie>
                            <Tooltip
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px' }}
                            />
                        </PieChart>
                    ) : (
                        <BarChart data={data}>
                            <Bar dataKey="value" fill={styleConfig.fill} radius={[2, 2, 0, 0]} />
                            <Tooltip
                                cursor={{ fill: 'transparent' }}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '10px' }}
                            />
                        </BarChart>
                    )}
                </ResponsiveContainer>
                {/* Chart Label Overlay */}
                <div className="absolute top-0 right-0 pointer-events-none">
                    <span className="text-[9px] font-bold text-slate-400 bg-white/80 backdrop-blur px-1.5 py-0.5 rounded border border-slate-100">
                        {insight.chartSpec?.metricName || 'Analysis'}
                    </span>
                </div>
            </div>
        );
    };

    // Helper for confidence display (capitalize)
    const confidenceDisplay = insight.confidence
        ? insight.confidence.charAt(0).toUpperCase() + insight.confidence.slice(1).toLowerCase()
        : 'Medium';

    return (
        <div className={`liquid-glass-premium rounded-3xl p-6 border-2 ${styleConfig.border} hover:shadow-xl transition-all duration-300 group h-full flex flex-col min-w-[300px]`}>

            {/* Header */}
            <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${styleConfig.bg} ${styleConfig.color}`}>
                        <Icon className="w-5 h-5" />
                    </div>
                    <div>
                        <div className={`text-[10px] font-black uppercase tracking-widest ${styleConfig.color}`}>
                            {styleConfig.label}
                        </div>
                        <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                            {confidenceDisplay} Confidence
                        </div>
                    </div>
                </div>
                {/* Impact Badge */}
                {insight.projectedImpact && (
                    <div className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide ${styleConfig.bg} ${styleConfig.color}`}>
                        {insight.projectedImpact}
                    </div>
                )}
            </div>

            {/* Content */}
            <h3 className="font-bold text-lg text-slate-900 leading-tight mb-2 line-clamp-2">
                {insight.title}
            </h3>
            <p className="text-sm text-slate-600 mb-2 line-clamp-2 flex-1">
                {insight.observation}
            </p>

            {/* Chart Area */}
            {renderChart()}

            {/* Footer */}
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                        Action Required
                    </span>
                </div>
                <div className={`w-8 h-8 rounded-full ${styleConfig.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <ArrowRight className={`w-4 h-4 ${styleConfig.color}`} />
                </div>
            </div>
        </div>
    );
};
