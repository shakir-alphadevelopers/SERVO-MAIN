import React from 'react';
import { ChartData } from '@/types/actionCenter';

interface MiniChartProps {
    data: ChartData;
    width?: number;
    height?: number;
}

export const MiniChart: React.FC<MiniChartProps> = ({
    data,
    width = 80,
    height = 24
}) => {
    if (!data?.values?.length || data.values.length < 2) return null;

    const { values, benchmark_line, trend } = data;
    const min = Math.min(...values, benchmark_line || Infinity);
    const max = Math.max(...values, benchmark_line || -Infinity);
    const range = max - min || 1;

    // Generate SVG path for sparkline
    const points = values.map((v, i) => {
        const x = (i / (values.length - 1)) * width;
        const y = height - ((v - min) / range) * height;
        return `${x},${y}`;
    });

    const pathD = `M ${points.join(' L ')}`;

    const trendColor = {
        up: '#22c55e',
        down: '#ef4444',
        flat: '#6b7280'
    }[trend || 'flat'];

    return (
        <svg width={width} height={height} className="overflow-visible">
            {/* Benchmark line */}
            {benchmark_line !== undefined && (
                <line
                    x1={0}
                    x2={width}
                    y1={height - ((benchmark_line - min) / range) * height}
                    y2={height - ((benchmark_line - min) / range) * height}
                    stroke="#9ca3af"
                    strokeDasharray="2,2"
                    strokeWidth={1}
                />
            )}

            {/* Sparkline */}
            <path
                d={pathD}
                fill="none"
                stroke={trendColor}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
            />

            {/* End dot */}
            <circle
                cx={width}
                cy={height - ((values[values.length - 1] - min) / range) * height}
                r={2}
                fill={trendColor}
            />
        </svg>
    );
};
