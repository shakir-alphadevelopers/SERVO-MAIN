import React from 'react';
import { BarChart as RechartsBarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Label } from 'recharts';

interface BarChartData {
    name: string;
    value: number;
    color?: string;
}

interface ChartSpec {
    title?: string;
    xLabel?: string;
    yLabel?: string;
    unit?: string;
    decimals?: number;
}

interface ChartProps {
    data: BarChartData[];
    spec?: ChartSpec;
    valueFormatter?: (value: number) => string;
    height?: number;
}

const COLORS = [
    '#4F46E5', // Indigo
    '#7C3AED', // Purple
    '#EC4899', // Pink
    '#F59E0B', // Amber
    '#10B981', // Emerald
    '#3B82F6', // Blue
    '#EF4444', // Red
    '#8B5CF6', // Violet
    '#06B6D4', // Cyan
];

export const BarChart: React.FC<ChartProps> = ({
    data,
    spec,
    valueFormatter,
    height = 200
}) => {
    // Default formatter with unit support
    const formatValue = (value: number) => {
        if (valueFormatter) return valueFormatter(value);
        const decimals = spec?.decimals ?? 2;
        const unit = spec?.unit || '';
        const formatted = typeof value === 'number' ? value.toFixed(decimals) : value;
        return unit ? `${unit}${formatted}` : formatted;
    };

    return (
        <div className="w-full">
            {/* Chart Title */}
            {spec?.title && (
                <div className="text-sm font-bold text-slate-600 uppercase tracking-wide mb-4">
                    {spec.title}
                </div>
            )}
            <ResponsiveContainer width="100%" height={height}>
                <RechartsBarChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.3} />
                    <XAxis
                        dataKey="name"
                        tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }}
                        axisLine={{ stroke: '#E2E8F0', strokeWidth: 1 }}
                    >
                        {spec?.xLabel && (
                            <Label value={spec.xLabel} offset={-10} position="insideBottom" style={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }} />
                        )}
                    </XAxis>
                    <YAxis
                        tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }}
                        axisLine={{ stroke: '#E2E8F0', strokeWidth: 1 }}
                        tickFormatter={(v) => formatValue(v)}
                    >
                        {spec?.yLabel && (
                            <Label value={spec.yLabel} angle={-90} position="insideLeft" style={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600, textAnchor: 'middle' }} />
                        )}
                    </YAxis>
                    <Tooltip
                        contentStyle={{
                            backgroundColor: 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                            border: '1px solid rgba(255, 255, 255, 0.4)',
                            borderRadius: '16px',
                            padding: '12px 16px',
                            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.6)'
                        }}
                        labelStyle={{
                            color: '#0F172A',
                            fontWeight: 700,
                            marginBottom: '4px',
                            fontSize: '13px'
                        }}
                        itemStyle={{
                            color: '#475569',
                            fontWeight: 600,
                            fontSize: '12px'
                        }}
                        formatter={(value: number) => [formatValue(value), spec?.yLabel || 'Value']}
                        cursor={{ fill: 'rgba(99, 102, 241, 0.1)' }}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {data.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={entry.color || COLORS[index % COLORS.length]}
                            />
                        ))}
                    </Bar>
                </RechartsBarChart>
            </ResponsiveContainer>
        </div>
    );
};
