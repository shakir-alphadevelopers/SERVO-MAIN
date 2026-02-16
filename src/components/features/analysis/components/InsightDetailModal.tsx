import React from 'react';
import { DeepInsight } from '@/types';
import { X, CheckCircle2, TrendingUp, AlertTriangle, Lightbulb, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    LineChart,
    Line,
    PieChart,
    Pie,
    Cell
} from 'recharts';

interface InsightDetailModalProps {
    insight: DeepInsight | null;
    onClose: () => void;
}

export const InsightDetailModal: React.FC<InsightDetailModalProps> = ({ insight, onClose }) => {
    if (!insight) return null;

    const renderChart = () => {
        if (!insight.chartData || !insight.chartSpec) return null;
        const { chartType, chartSpec, chartData } = insight;

        // Common Colors
        const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

        if (chartType === 'line') {
            return (
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey={chartSpec.xKey} tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                        <Line type="monotone" dataKey={chartSpec.yKey} stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 8 }} />
                    </LineChart>
                </ResponsiveContainer>
            );
        }

        if (chartType === 'pie') {
            return (
                <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                        <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey={chartSpec.yKey}
                        >
                            {chartData.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip />
                    </PieChart>
                </ResponsiveContainer>
            );
        }

        // Default Bar
        return (
            <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                        dataKey={chartSpec.xKey}
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        interval={0}
                        angle={-45}
                        textAnchor="end"
                    />
                    <YAxis
                        tick={{ fontSize: 10, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip
                        cursor={{ fill: '#f1f5f9' }}
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar
                        dataKey={chartSpec.yKey}
                        fill={insight.insightType === 'RISK' ? '#ef4444' : insight.insightType === 'DRIVER' ? '#10b981' : '#6366f1'}
                        radius={[4, 4, 0, 0]}
                    />
                </BarChart>
            </ResponsiveContainer>
        );
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-end">
                {/* Backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm transition-opacity"
                />

                {/* Modal Panel */}
                <motion.div
                    initial={{ x: '100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '100%' }}
                    transition={{ type: "spring", damping: 25, stiffness: 200 }}
                    className="relative w-full max-w-2xl h-full bg-white shadow-2xl flex flex-col overflow-hidden"
                >
                    {/* Header */}
                    <div className="p-8 border-b border-slate-100 flex items-start justify-between bg-white z-10">
                        <div>
                            <div className="flex items-center gap-3 mb-3">
                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${insight.insightType === 'DRIVER' ? 'bg-emerald-100 text-emerald-700' :
                                    insight.insightType === 'RISK' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700'
                                    }`}>
                                    {insight.insightType}
                                </span>
                                <span className="text-slate-400 text-xs font-bold uppercase tracking-wide">
                                    {insight.confidence} Confidence
                                </span>
                            </div>
                            <h2 className="text-2xl font-black text-slate-900 leading-tight">
                                {insight.title}
                            </h2>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                        >
                            <X className="w-6 h-6 text-slate-400" />
                        </button>
                    </div>

                    {/* Scrollable Content */}
                    <div className="flex-1 overflow-y-auto p-8 space-y-8">

                        {/* Chart Section */}
                        {insight.chartData && (
                            <div className="bg-slate-50 border border-slate-100 rounded-3xl p-6">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="text-xs font-black text-slate-400 uppercase tracking-widest">
                                        Data Evidence
                                    </div>
                                </div>
                                {renderChart()}
                                {insight.chartReason && (
                                    <div className="mt-4 text-xs text-slate-500 italic text-center">
                                        "{insight.chartReason}"
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Analysis Sections */}
                        <div className="space-y-6">
                            {/* Observation */}
                            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-indigo-50 rounded-lg">
                                        <BarChart3 className="w-4 h-4 text-indigo-600" />
                                    </div>
                                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Observation</span>
                                </div>
                                <p className="text-slate-700 font-medium leading-relaxed">
                                    {insight.observation}
                                </p>
                            </div>

                            {/* Conclusion */}
                            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-emerald-50 rounded-lg">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    </div>
                                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Conclusion</span>
                                </div>
                                <p className="text-slate-700 font-medium leading-relaxed">
                                    {insight.conclusion}
                                </p>
                            </div>

                            {/* Justification */}
                            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="p-2 bg-amber-50 rounded-lg">
                                        <Lightbulb className="w-4 h-4 text-amber-600" />
                                    </div>
                                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Justification</span>
                                </div>
                                <p className="text-slate-600 text-sm leading-relaxed">
                                    {insight.justification}
                                </p>
                            </div>
                        </div>

                        {/* Action / Recommendation (Sticky Bottom feel but simple block for now) */}
                        <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl p-8 text-white shadow-xl">
                            <div className="flex items-center gap-3 mb-4">
                                <TrendingUp className="w-5 h-5 text-indigo-200" />
                                <span className="text-xs font-black text-indigo-200 uppercase tracking-widest">Recommended Action</span>
                            </div>
                            <p className="text-lg font-bold leading-normal mb-6">
                                {insight.recommendation}
                            </p>
                            <div className="inline-flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white/10">
                                <span className="text-xs font-medium text-indigo-100">Projected Impact:</span>
                                <span className="text-sm font-black text-white">{insight.projectedImpact}</span>
                            </div>
                        </div>

                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
