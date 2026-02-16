
import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid } from 'recharts';
import { ColorInsight } from '@/types/insights';

export default function ColorChart({ data }: { data: ColorInsight[] }) {
    if (data.length === 0) {
        return (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 h-[350px] flex items-center justify-center">
                <p className="text-slate-400">No color data available yet.</p>
            </div>
        )
    }

    // Format data for chart
    const chartData = data.map(d => ({
        name: d.hex,
        winRate: (d.winRate * 100),
        count: d.testCount,
        hex: d.hex
    }));

    return (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-slate-900">Color Performance</h3>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">By Win Rate</span>
            </div>

            <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 30 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                        <XAxis type="number" unit="%" hide />
                        <YAxis
                            type="category"
                            dataKey="name"
                            width={50}
                            tick={(props) => <CustomYTick {...props} />}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="winRate" radius={[0, 4, 4, 0]} barSize={24}>
                            {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.hex} stroke="#cbd5e1" strokeWidth={1} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

const CustomYTick = ({ x, y, payload }: any) => {
    return (
        <foreignObject x={x - 40} y={y - 12} width={30} height={24}>
            <div
                className="w-full h-full rounded shadow-sm border border-slate-200"
                style={{ backgroundColor: payload.value }}
            />
        </foreignObject>
    );
};

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        const data = payload[0].payload;
        return (
            <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl text-xs">
                <div className="flex items-center gap-2 mb-2">
                    <div className="w-4 h-4 rounded border border-white/20" style={{ backgroundColor: data.hex }} />
                    <p className="font-mono">{data.hex}</p>
                </div>
                <p className="font-bold mb-1">Win Rate: {data.winRate.toFixed(1)}%</p>
                <p className="text-slate-400">Sample size: {data.count} creatives</p>
            </div>
        );
    }
    return null;
};
