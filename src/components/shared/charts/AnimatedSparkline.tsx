import React from 'react';
import { LineChart, Line, ResponsiveContainer, YAxis } from 'recharts';
import { motion } from 'framer-motion';

interface SparklineDataPoint {
    value: number;
    label?: string;
}

interface AnimatedSparklineProps {
    data: SparklineDataPoint[];
    color?: string;
    height?: number;
    showTrend?: boolean;
    className?: string;
}

export const AnimatedSparkline: React.FC<AnimatedSparklineProps> = ({
    data,
    color = '#667eea',
    height = 40,
    showTrend = true,
    className = ''
}) => {
    // Calculate trend
    const trend = data.length >= 2
        ? data[data.length - 1].value > data[0].value ? 'up' : 'down'
        : 'neutral';

    const trendColor = trend === 'up' ? '#10b981' : trend === 'down' ? '#ef4444' : color;

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
            className={`relative ${className}`}
        >
            <ResponsiveContainer width="100%" height={height}>
                <LineChart data={data}>
                    <YAxis hide domain={['dataMin', 'dataMax']} />
                    <Line
                        type="monotone"
                        dataKey="value"
                        stroke={showTrend ? trendColor : color}
                        strokeWidth={2}
                        dot={false}
                        animationDuration={1000}
                        animationEasing="ease-in-out"
                    />
                </LineChart>
            </ResponsiveContainer>

            {/* Trend Indicator */}
            {showTrend && trend !== 'neutral' && (
                <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    className="absolute top-0 right-0 text-xs font-bold"
                    style={{ color: trendColor }}
                >
                    {trend === 'up' ? '↗' : '↘'}
                </motion.div>
            )}
        </motion.div>
    );
};

export default AnimatedSparkline;
