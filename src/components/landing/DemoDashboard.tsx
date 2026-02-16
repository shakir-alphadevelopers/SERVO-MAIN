
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    TrendingUp, ShieldAlert, ListChecks, BarChart3,
    Zap, Sparkles, MousePointer2, Maximize2, SignalHigh,
    ArrowRight, Info
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, Cell
} from 'recharts';
import { DEMO_METRICS, DEMO_CHART_DATA, DEMO_INSIGHTS } from './demo-data';
import "@/styles/liquid-glass.css";

// --- ANIMATED EXTENSIONS ---

const AnimatedCounter = ({ end, duration = 2, prefix = '', suffix = '' }: any) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
        let startTime: number;
        let animationFrame: number;

        // Parse end value (remove non-numeric chars for calculation)
        const numericEnd = parseFloat(end.replace(/[^0-9.]/g, ''));

        const animate = (timestamp: number) => {
            if (!startTime) startTime = timestamp;
            const progress = timestamp - startTime;
            const percentage = Math.min(progress / (duration * 1000), 1);

            // EaseOutQuart
            const ease = 1 - Math.pow(1 - percentage, 4);

            setCount(numericEnd * ease);

            if (percentage < 1) {
                animationFrame = requestAnimationFrame(animate);
            }
        };

        animationFrame = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrame);
    }, [end, duration]);

    // Formatting helper
    const formatted = () => {
        // If original had decimals, keep them
        const hasDecimals = end.includes('.');
        const val = hasDecimals ? count.toFixed(2) : Math.round(count);
        return `${prefix}${val}${suffix}`;
    };

    return <>{formatted()}</>;
};

export const DemoDashboard = () => {
    const [activeTab, setActiveTab] = useState('overview');
    const [hoveredInsight, setHoveredInsight] = useState<string | null>(null);

    return (
        <div className="w-full max-w-6xl mx-auto perspective-1000">
            {/* --- BROWSER WINDOW CONTAINER --- */}
            <motion.div
                initial={{ opacity: 0, y: 100, rotateX: 10 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 1, ease: "circOut" }}
                className="relative bg-slate-50 rounded-[2rem] shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[800px] md:h-[700px]"
            >
                {/* Window Controls */}
                <div className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-20 relative">
                    <div className="flex gap-2">
                        <div className="w-3 h-3 rounded-full bg-rose-400" />
                        <div className="w-3 h-3 rounded-full bg-amber-400" />
                        <div className="w-3 h-3 rounded-full bg-emerald-400" />
                    </div>
                    <div className="bg-slate-100 px-4 py-1.5 rounded-lg text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Live Audit
                    </div>
                </div>

                {/* --- APP CONTENT --- */}
                <div className="flex-1 flex overflow-hidden">

                    {/* SIDEBAR (Matches Real App) */}
                    <div className="w-20 border-r border-slate-100 bg-white flex flex-col items-center py-8 gap-6 z-10 hidden md:flex">
                        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-200 mb-4">
                            <Zap className="w-6 h-6 text-white" />
                        </div>
                        {[BarChart3, ListChecks, ShieldAlert].map((Icon, i) => (
                            <div key={i} className={`p-3 rounded-xl transition-all ${i === 0 ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>
                                <Icon className="w-5 h-5" />
                            </div>
                        ))}
                    </div>

                    {/* MAIN CANVAS */}
                    <div className="flex-1 bg-slate-50/50 relative overflow-y-auto p-8 custom-scrollbar">
                        {/* Mesh Gradient Background (Subtle) */}
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-100/40 via-transparent to-transparent pointer-events-none" />

                        {/* HEADER */}
                        <div className="flex justify-between items-end mb-8 relative z-10">
                            <div>
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    whileInView={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1"
                                >
                                    <Sparkles className="w-3 h-3 text-indigo-500" /> AI Analysis Ready
                                </motion.div>
                                <motion.h2
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className="text-3xl font-black text-slate-900"
                                >
                                    Performance Overview
                                </motion.h2>
                            </div>
                            <motion.div
                                initial={{ opacity: 0, scale: 0.8 }}
                                whileInView={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.4 }}
                                className="bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-2 flex text-xs font-bold text-slate-600"
                            >
                                Oct 24 - Nov 24
                            </motion.div>
                        </div>

                        {/* KPI GRID */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 relative z-10">
                            {[
                                { label: 'Total Spend', value: DEMO_METRICS.spend, trend: DEMO_METRICS.spend_growth, color: 'text-slate-900' },
                                { label: 'ROAS', value: DEMO_METRICS.roas, trend: DEMO_METRICS.roas_growth, color: 'text-indigo-600' },
                                { label: 'CPA', value: DEMO_METRICS.cpa, trend: DEMO_METRICS.cpa_trend, color: 'text-slate-900', good: true },
                                { label: 'Conversions', value: DEMO_METRICS.cnt, trend: '+8%', color: 'text-slate-900' },
                            ].map((kpi, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.4 + (i * 0.1) }}
                                    className="liquid-glass-premium p-6 rounded-2xl bg-white shadow-sm hover:shadow-md transition-all group"
                                >
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{kpi.label}</div>
                                    <div className={`text-2xl font-black ${kpi.color} mb-1 group-hover:scale-105 transition-transform origin-left`}>
                                        {kpi.value}
                                    </div>
                                    <div className={`text-xs font-bold ${kpi.good || kpi.trend.includes('+') ? 'text-emerald-500' : 'text-slate-400'}`}>
                                        {kpi.trend} <span className="text-slate-300 font-medium">vs last mo</span>
                                    </div>
                                </motion.div>
                            ))}
                        </div>

                        {/* SPLIT VIEW: CHART & INSIGHTS */}
                        <div className="flex flex-col lg:flex-row gap-6 h-[400px]">

                            {/* CHART AREA */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                whileInView={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.6 }}
                                className="flex-1 bg-white rounded-3xl border border-slate-100 shadow-sm p-6 relative overflow-hidden"
                            >
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="font-bold text-slate-900">Revenue Trend</h3>
                                    <BarChart3 className="w-4 h-4 text-slate-300" />
                                </div>
                                <div className="h-[300px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart data={DEMO_CHART_DATA}>
                                            <defs>
                                                <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} dy={10} />
                                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                                            <Tooltip
                                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="value"
                                                stroke="#6366f1"
                                                strokeWidth={3}
                                                fillOpacity={1}
                                                fill="url(#colorVal)"
                                                animationDuration={2000}
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                </div>
                            </motion.div>

                            {/* INSIGHTS COLUMN */}
                            <div className="lg:w-[320px] flex flex-col gap-4">
                                {DEMO_INSIGHTS.map((insight, i) => (
                                    <motion.div
                                        key={i}
                                        initial={{ opacity: 0, x: 50 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.8 + (i * 0.2) }}
                                        whileHover={{ scale: 1.02, y: -4 }}
                                        className={`p-5 rounded-2xl border-l-4 shadow-sm bg-white cursor-pointer relative overflow-hidden group ${insight.category === 'Performance Drivers' ? 'border-emerald-400' : 'border-amber-400'
                                            }`}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded ${insight.category === 'Performance Drivers' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                                                }`}>
                                                {insight.category === 'Performance Drivers' ? 'Opportunity' : 'Risk'}
                                            </span>
                                            <SignalHigh className={`w-3 h-3 ${insight.category === 'Performance Drivers' ? 'text-emerald-500' : 'text-amber-500'}`} />
                                        </div>

                                        <h4 className="font-bold text-slate-800 text-sm mb-2 leading-tight group-hover:text-indigo-600 transition-colors">
                                            {insight.title}
                                        </h4>
                                        <p className="text-xs text-slate-500 leading-relaxed line-clamp-2 mb-3">
                                            {insight.observation}
                                        </p>

                                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider group-hover:text-indigo-500 transition-colors">
                                            Explore <ArrowRight className="w-3 h-3" />
                                        </div>

                                        {/* Hover Highlight */}
                                        <div className="absolute inset-0 bg-indigo-50/0 group-hover:bg-indigo-50/30 transition-colors pointer-events-none" />
                                    </motion.div>
                                ))}

                                <motion.div
                                    initial={{ opacity: 0 }}
                                    whileInView={{ opacity: 1 }}
                                    transition={{ delay: 1.2 }}
                                    className="mt-auto p-4 rounded-xl bg-indigo-600 text-white text-center shadow-lg shadow-indigo-200 cursor-pointer hover:bg-indigo-700 transition-colors"
                                >
                                    <p className="text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2">
                                        <Sparkles className="w-3 h-3" /> View All 14 Insights
                                    </p>
                                </motion.div>
                            </div>

                        </div>
                    </div>
                </div>

                {/* --- FLOATING CURSOR SIMULATION --- */}
                <motion.div
                    animate={{
                        x: [20, 150, 150, 400, 400],
                        y: [400, 300, 300, 150, 150],
                        opacity: [0, 1, 1, 1, 0]
                    }}
                    transition={{
                        duration: 8,
                        repeat: Infinity,
                        repeatDelay: 2
                    }}
                    className="absolute z-50 pointer-events-none drop-shadow-xl"
                >
                    <MousePointer2 className="w-6 h-6 text-slate-900 fill-white" />
                    <div className="absolute top-5 left-5 bg-slate-900 text-white text-[10px] font-bold px-2 py-1 rounded whitespace-nowrap">
                        Sarah is analyzing...
                    </div>
                </motion.div>

            </motion.div>
        </div>
    );
};
