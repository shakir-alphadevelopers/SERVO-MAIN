import React, { useState, useMemo } from 'react';
import {
    ResponsiveContainer,
    ComposedChart,
    Line,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';
import { LineChart, ChevronDown, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PerformanceAnalyticsChartProps {
    data: any[];
}

const METRICS = [
    { value: 'spend', label: 'Spend', color: '#EC4899', format: 'currency' },
    { value: 'conversions', label: 'Results', color: '#6366F1', format: 'number' },
    { value: 'cpa', label: 'CPA', color: '#F59E0B', format: 'currency' },
    { value: 'roas', label: 'ROAS', color: '#10B981', format: 'number' },
    { value: 'clicks', label: 'Clicks', color: '#8B5CF6', format: 'number' },
    { value: 'cpc', label: 'CPC', color: '#3B82F6', format: 'currency' },
    { value: 'ctr', label: 'CTR', color: '#06B6D4', format: 'percent' },
    { value: 'impressions', label: 'Impressions', color: '#64748B', format: 'compact' },
    { value: 'cpm', label: 'CPM', color: '#EF4444', format: 'currency' }
];

type TimeRange = '7D' | '30D' | 'ALL';

export const PerformanceAnalyticsChart: React.FC<PerformanceAnalyticsChartProps> = ({ data }) => {
    const [chartType, setChartType] = useState<'line' | 'bar'>('line');
    const [primaryMetric, setPrimaryMetric] = useState(METRICS[1]); // Default: Results
    const [secondaryMetrics, setSecondaryMetrics] = useState<typeof METRICS>([METRICS[0]]); // Default: Spend
    const [timeRange, setTimeRange] = useState<TimeRange>('30D');
    const [isMultiSelectOpen, setIsMultiSelectOpen] = useState(false);

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const formatValue = (value: number, type: string) => {
        if (type === 'currency') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(value);
        if (type === 'percent') return new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2 }).format(value / 100);
        if (type === 'compact') return new Intl.NumberFormat('en-US', { notation: 'compact' }).format(value);
        return new Intl.NumberFormat('en-US').format(value);
    };

    // Filter Data based on TimeRange
    const filteredData = useMemo(() => {
        if (timeRange === 'ALL') return data;
        const days = timeRange === '7D' ? 7 : 30;
        // Assuming data is sorted ascending by date (standard for time series)
        // If not, we'd need to sort. Taking last N items logic:
        return data.slice(-days);
    }, [data, timeRange]);

    // --- ANIMATION MAGIC: Map dynamic keys to stable keys ---
    const animData = useMemo(() => {
        return filteredData.map(d => {
            const point: any = {
                ...d,
                _activePrimary: d[primaryMetric.value] || 0,
            };
            // Add secondary metrics dynamically
            secondaryMetrics.forEach(m => {
                point[`_activeSecondary_${m.value}`] = d[m.value] || 0;
            });
            return point;
        });
    }, [filteredData, primaryMetric, secondaryMetrics]);


    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-slate-900/95 backdrop-blur-md text-white p-4 rounded-xl shadow-2xl border border-white/10 text-xs min-w-[220px] animate-in fade-in zoom-in-95 duration-200">
                    <p className="text-slate-400 font-bold mb-3 uppercase tracking-wider text-[10px]">{formatDate(label)}</p>
                    <div className="space-y-2">
                        {/* Primary Metric Highlight */}
                        <div className="flex justify-between items-center gap-4 bg-white/10 p-2 rounded-lg border border-white/5 mx-[-4px]">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: primaryMetric.color }} />
                                <span className="text-white font-bold">{primaryMetric.label} (Pri):</span>
                            </div>
                            <span className="font-mono font-bold text-white text-sm">
                                {formatValue(payload[0]?.payload[primaryMetric.value], primaryMetric.format)}
                            </span>
                        </div>

                        {/* Secondary Metrics */}
                        {secondaryMetrics.map(metric => {
                            const val = payload[0]?.payload[metric.value];
                            return (
                                <div key={metric.value} className="flex justify-between items-center gap-4 px-1">
                                    <div className="flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: metric.color }} />
                                        <span className="text-slate-300 font-medium">{metric.label}:</span>
                                    </div>
                                    <span className="font-mono font-bold text-slate-200">
                                        {formatValue(val, metric.format)}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        }
        return null;
    };

    // Primary Metric Select
    const PrimaryMetricSelect = () => (
        <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden sm:block">Primary</span>
            <div className="relative group">
                <select
                    value={primaryMetric.value}
                    onChange={(e) => setPrimaryMetric(METRICS.find(m => m.value === e.target.value) || METRICS[0])}
                    className="appearance-none bg-white border border-slate-200 text-slate-700 text-xs font-bold py-1.5 pl-3 pr-8 rounded-lg cursor-pointer hover:border-indigo-300 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-100"
                >
                    {METRICS.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
            </div>
        </div>
    );

    // Multi-Select for Secondary Controls
    const SecondaryMetricMultiSelect = () => (
        <div className="flex items-center gap-2 relative">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden sm:block">Compare</span>
            <div className="relative">
                <button
                    onClick={() => setIsMultiSelectOpen(!isMultiSelectOpen)}
                    className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold py-1.5 px-3 rounded-lg hover:border-indigo-300 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-100 min-w-[100px] justify-between"
                >
                    <span className="truncate max-w-[80px]">
                        {secondaryMetrics.length === 0 ? 'Select...' :
                            secondaryMetrics.length === 1 ? secondaryMetrics[0].label :
                                `${secondaryMetrics.length} Metrics`}
                    </span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {/* Dropdown Menu */}
                <AnimatePresence>
                    {isMultiSelectOpen && (
                        <>
                            <div className="fixed inset-0 z-10" onClick={() => setIsMultiSelectOpen(false)} />
                            <motion.div
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 5 }}
                                transition={{ duration: 0.15 }}
                                className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-20 overflow-hidden py-1"
                            >
                                <div className="px-3 py-2 border-b border-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Select Metrics
                                </div>
                                <div className="max-h-[240px] overflow-y-auto">
                                    {METRICS.filter(m => m.value !== primaryMetric.value).map(metric => {
                                        const isSelected = secondaryMetrics.some(sm => sm.value === metric.value);
                                        return (
                                            <div
                                                key={metric.value}
                                                onClick={() => {
                                                    setSecondaryMetrics(prev =>
                                                        isSelected ? prev.filter(p => p.value !== metric.value) : [...prev, metric]
                                                    );
                                                }}
                                                className={`flex items-center justify-between px-4 py-2 text-xs font-medium cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-2 h-2 rounded-full ${isSelected ? '' : 'opacity-30'}`} style={{ backgroundColor: metric.color }} />
                                                    <span>{metric.label}</span>
                                                </div>
                                                {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                                            </div>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        </>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );

    return (
        <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 relative overflow-hidden performance-chart">
            {/* Background Gradient Decoration */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-slate-50 rounded-full blur-3xl -z-10 opacity-50 translate-x-1/3 -translate-y-1/3" />

            {/* Header Controls */}
            <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 mb-10">
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <div className="p-2.5 bg-indigo-50 rounded-xl text-indigo-600">
                            <LineChart className="w-5 h-5" />
                        </div>
                        <h2 className="text-xl font-black text-slate-900 tracking-tight">Performance Analytics</h2>
                    </div>
                    <p className="text-slate-500 font-medium text-sm ml-14">Real-time auction intelligence & trends</p>
                </div>

                <div className="flex flex-wrap items-center gap-4 bg-slate-50/50 p-1.5 rounded-2xl border border-slate-100">

                    {/* Timeframe Filter */}
                    <div className="flex bg-white rounded-xl shadow-sm border border-slate-100 p-1">
                        {(['7D', '30D', 'ALL'] as TimeRange[]).map((range) => (
                            <button
                                key={range}
                                onClick={() => setTimeRange(range)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${timeRange === range
                                    ? 'bg-slate-900 text-white shadow-md'
                                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
                            >
                                {range}
                            </button>
                        ))}
                    </div>

                    <div className="w-px h-6 bg-slate-200 hidden md:block" />

                    {/* Chart Type */}
                    <div className="flex bg-white rounded-xl shadow-sm border border-slate-100 p-1">
                        <button onClick={() => setChartType('line')} className={`p-1.5 rounded-lg transition-all ${chartType === 'line' ? 'bg-slate-100 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>
                            <LineChart className="w-4 h-4" />
                        </button>
                        <button onClick={() => setChartType('bar')} className={`p-1.5 rounded-lg transition-all ${chartType === 'bar' ? 'bg-slate-100 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>
                            <div className="rotate-90"><LineChart className="w-4 h-4" /></div> {/* Quick bar icon hack or import BarChart3 */}
                        </button>
                    </div>

                    <div className="w-px h-6 bg-slate-200 hidden md:block" />

                    {/* Metric Selectors */}
                    <div className="flex gap-4 items-center">
                        <PrimaryMetricSelect />
                        <SecondaryMetricMultiSelect />
                    </div>
                </div>
            </div>

            {/* Chart Area */}
            <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={animData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorPrimary" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={primaryMetric.color} stopOpacity={0.2} />
                                <stop offset="95%" stopColor={primaryMetric.color} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                            dataKey="date"
                            tickFormatter={formatDate}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                            dy={10}
                            minTickGap={30}
                        />
                        <YAxis
                            yAxisId="left"
                            orientation="left"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                            tickFormatter={(v) => formatValue(v, 'compact')}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 600 }}
                            tickFormatter={(v) => formatValue(v, 'compact')}
                        />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }} />

                        {/* Primary Metric */}
                        {chartType === 'line' ? (
                            <Line
                                yAxisId="left"
                                type="monotone"
                                dataKey="_activePrimary"
                                stroke={primaryMetric.color}
                                strokeWidth={4}
                                dot={{ r: 4, fill: '#fff', strokeWidth: 2, stroke: primaryMetric.color }}
                                activeDot={{ r: 6, strokeWidth: 0, fill: primaryMetric.color }}
                                animationDuration={1000}
                                isAnimationActive={true}
                            />
                        ) : (
                            <Bar
                                yAxisId="left"
                                dataKey="_activePrimary"
                                fill={primaryMetric.color}
                                radius={[4, 4, 0, 0]}
                                barSize={20}
                                animationDuration={1000}
                                isAnimationActive={true}
                            />
                        )}

                        {/* Secondary Metrics (Mapped) */}
                        {secondaryMetrics.map((metric) => (
                            <Line
                                key={metric.value}
                                yAxisId="right"
                                type="monotone"
                                dataKey={`_activeSecondary_${metric.value}`}
                                stroke={metric.color}
                                strokeWidth={3}
                                strokeDasharray="0"
                                dot={false}
                                activeDot={{ r: 5, strokeWidth: 0, fill: metric.color }}
                                animationDuration={1000}
                                isAnimationActive={true}
                            />
                        ))}

                    </ComposedChart>
                </ResponsiveContainer>
            </div>

            {/* Legend / Key below - CENTERED */}
            <div className="flex flex-wrap justify-center gap-6 mt-6 border-t border-slate-100 pt-6">
                <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 rounded-full border border-slate-100">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: primaryMetric.color }} />
                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wide">{primaryMetric.label} (Pri)</span>
                </div>
                {secondaryMetrics.map(metric => (
                    <div key={metric.value} className="flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-slate-100 shadow-sm">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: metric.color }} />
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">{metric.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};
