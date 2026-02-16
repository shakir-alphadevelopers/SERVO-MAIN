
import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { CompositionInsight } from '@/types/insights';

export default function CompositionChart({ data }: { data: CompositionInsight[] }) {
    if (data.length === 0) {
        return (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 h-[350px] flex items-center justify-center">
                <p className="text-slate-400">No composition data available yet.</p>
            </div>
        )
    }

    const chartData = data.map(d => ({
        name: formatCompositionName(d.type),
        winRate: (d.winRate * 100),
        count: d.testCount,
        rawName: d.type
    }));

    return (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-slate-900">Composition Trends</h3>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">Top Layouts</span>
            </div>

            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            interval={0}
                        />
                        <YAxis
                            unit="%"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 11, fill: '#64748b' }}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="winRate" radius={[4, 4, 0, 0]} barSize={40}>
                            {chartData.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={index === 0 ? '#4f46e5' : '#818cf8'} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

function formatCompositionName(type: string) {
    return type
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        const data = payload[0].payload;
        return (
            <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl text-xs">
                <p className="font-bold mb-1">{data.name}</p>
                <div className="space-y-1 text-slate-300">
                    <p>Win Rate: <span className="text-white font-medium">{data.winRate.toFixed(1)}%</span></p>
                    <p>Samples: {data.count}</p>
                </div>
            </div>
        );
    }
    return null;
};
