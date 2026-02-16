import React from 'react';
import { PieChart as RechartsPieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

interface PieChartData {
    name: string;
    value: number;
    color?: string;
}

interface ChartSpec {
    title?: string;
    unit?: string;
    decimals?: number;
}

interface ChartProps {
    data: PieChartData[];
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
];

export const PieChart: React.FC<ChartProps> = ({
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

    const renderLabel = (entry: any) => {
        const percent = ((entry.value / data.reduce((sum, d) => sum + d.value, 0)) * 100).toFixed(0);
        return `${percent}%`;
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
                <RechartsPieChart>
                    <Pie
                        data={data}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={renderLabel}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                    >
                        {data.map((entry, index) => (
                            <Cell
                                key={`cell-${index}`}
                                fill={entry.color || COLORS[index % COLORS.length]}
                            />
                        ))}
                    </Pie>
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
                        formatter={(value: number) => [formatValue(value), 'Value']}
                    />
                    <Legend
                        wrapperStyle={{ fontSize: '12px', fontWeight: 600 }}
                        iconType="circle"
                    />
                </RechartsPieChart>
            </ResponsiveContainer>
        </div>
    );
};
