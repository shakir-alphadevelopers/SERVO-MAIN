import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { motion } from 'framer-motion';
import "@/styles/liquid-glass.css";

interface PerformanceChartProps {
    data?: Array<{
        date: string;
        [key: string]: string | number;
    }>;
    language: 'ENG' | 'LV';
}

// Predefined safe metric pairs
const METRIC_PAIRS = [
    { left: 'spend', right: 'roas', leftLabel: 'Spend (€)', rightLabel: 'ROAS' },
    { left: 'spend', right: 'cpa', leftLabel: 'Spend (€)', rightLabel: 'CPA (€)' },
    { left: 'impressions', right: 'ctr', leftLabel: 'Impressions', rightLabel: 'CTR (%)' },
    { left: 'clicks', right: 'conversions', leftLabel: 'Clicks', rightLabel: 'Conversions' }
];

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ data, language }) => {
    const isLV = language === 'LV';
    const [selectedPair, setSelectedPair] = useState(0);

    // Generate sample data if none provided
    const chartData = data || [
        { date: 'Day 1', spend: 120, roas: 2.4, cpa: 12.5, impressions: 15000, ctr: 2.1, clicks: 315, conversions: 25 },
        { date: 'Day 2', spend: 135, roas: 2.8, cpa: 11.2, impressions: 18000, ctr: 2.3, clicks: 414, conversions: 32 },
        { date: 'Day 3', spend: 145, roas: 3.1, cpa: 10.8, impressions: 19500, ctr: 2.5, clicks: 488, conversions: 38 },
        { date: 'Day 4', spend: 150, roas: 2.9, cpa: 11.5, impressions: 20000, ctr: 2.4, clicks: 480, conversions: 35 },
        { date: 'Day 5', spend: 160, roas: 3.3, cpa: 10.2, impressions: 21000, ctr: 2.6, clicks: 546, conversions: 42 },
        { date: 'Day 6', spend: 155, roas: 3.0, cpa: 10.9, impressions: 20500, ctr: 2.5, clicks: 513, conversions: 38 },
        { date: 'Day 7', spend: 165, roas: 3.5, cpa: 9.8, impressions: 22000, ctr: 2.7, clicks: 594, conversions: 45 }
    ];

    const currentPair = METRIC_PAIRS[selectedPair];

    const CustomTooltip = ({ active, payload }: any) => {
        if (!active || !payload || !payload.length) return null;

        return (
            <div className="liquid-glass-premium p-4 rounded-xl shadow-lg border border-slate-200">
                <p className="text-sm font-bold text-slate-900 mb-2">{payload[0].payload.date}</p>
                {payload.map((entry: any, index: number) => (
                    <div key={index} className="flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: entry.color }} />
                        <span className="text-slate-600">{entry.name}:</span>
                        <span className="font-bold text-slate-900">{entry.value.toLocaleString()}</span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
        >
            <div className="liquid-glass-premium p-6 hover-shine">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="text-xl font-black text-slate-900">
                            {isLV ? 'Veiktspējas Grafiks' : 'Performance Chart'}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">
                            {isLV ? 'Divasu diagramma ar metriku salīdzinājumu' : 'Dual-axis chart with metric comparison'}
                        </p>
                    </div>

                    {/* Metric Pair Selector */}
                    <div className="flex gap-2">
                        {METRIC_PAIRS.map((pair, index) => (
                            <motion.button
                                key={index}
                                onClick={() => setSelectedPair(index)}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${selectedPair === index
                                    ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-md'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                {pair.leftLabel.split(' ')[0]} vs {pair.rightLabel.split(' ')[0]}
                            </motion.button>
                        ))}
                    </div>
                </div>

                {/* Chart */}
                <motion.div
                    key={selectedPair}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                    className="h-80"
                >
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                                dataKey="date"
                                stroke="#64748b"
                                style={{ fontSize: '12px', fontWeight: 600 }}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#6366f1"
                                style={{ fontSize: '12px', fontWeight: 600 }}
                                label={{ value: currentPair.leftLabel, angle: -90, position: 'insideLeft', style: { fontSize: '12px', fontWeight: 700 } }}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#8b5cf6"
                                style={{ fontSize: '12px', fontWeight: 600 }}
                                label={{ value: currentPair.rightLabel, angle: 90, position: 'insideRight', style: { fontSize: '12px', fontWeight: 700 } }}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend
                                wrapperStyle={{ fontSize: '14px', fontWeight: 600 }}
                                iconType="circle"
                            />
                            <Line
                                yAxisId="left"
                                type="monotone"
                                dataKey={currentPair.left}
                                stroke="#6366f1"
                                strokeWidth={3}
                                dot={{ fill: '#6366f1', r: 5 }}
                                activeDot={{ r: 7 }}
                                name={currentPair.leftLabel}
                                animationDuration={1000}
                                animationEasing="ease-in-out"
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey={currentPair.right}
                                stroke="#8b5cf6"
                                strokeWidth={3}
                                dot={{ fill: '#8b5cf6', r: 5 }}
                                activeDot={{ r: 7 }}
                                name={currentPair.rightLabel}
                                animationDuration={1000}
                                animationEasing="ease-in-out"
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </motion.div>

                {/* Chart Info */}
                <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                        <span className="text-lg">💡</span>
                        <p>
                            {isLV
                                ? 'Izvēlieties metriku pāri, lai salīdzinātu dažādus veiktspējas rādītājus laika gaitā.'
                                : 'Select a metric pair to compare different performance indicators over time.'}
                        </p>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};
