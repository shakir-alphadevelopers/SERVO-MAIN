import React from 'react';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Label } from 'recharts';

interface LineChartData {
    name: string;
    [key: string]: string | number;
}

interface ChartSpec {
    title?: string;
    xLabel?: string;
    yLabel?: string;
    unit?: string;
    decimals?: number;
}

interface ChartProps {
    data: LineChartData[];
    spec?: ChartSpec;
    lines?: { key: string; color: string; name: string }[];
    valueFormatter?: (value: number) => string;
    height?: number;
}

const COLORS = ['#4F46E5', '#EC4899', '#10B981', '#F59E0B', '#3B82F6'];

export const LineChart: React.FC<ChartProps> = ({
    data,
    spec,
    lines,
    valueFormatter,
    height = 300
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
                <RechartsLineChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 30 }}>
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
                        cursor={{ stroke: 'rgba(99, 102, 241, 0.3)', strokeWidth: 2 }}
                    />
                    <Legend
                        wrapperStyle={{ fontSize: '12px', fontWeight: 600 }}
                        iconType="line"
                    />
                    {lines?.map((line, index) => (
                        <Line
                            key={line.key}
                            type="monotone"
                            dataKey={line.key}
                            name={line.name}
                            stroke={line.color || COLORS[index % COLORS.length]}
                            strokeWidth={3}
                            dot={{ r: 4, fill: line.color || COLORS[index % COLORS.length] }}
                            activeDot={{ r: 6, strokeWidth: 2, stroke: '#fff' }}
                        />
                    ))}
                </RechartsLineChart>
            </ResponsiveContainer>
        </div>
    );
};
