import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MetricCardProps {
    label: string;
    value: string;
    subValue?: string;
    trend?: {
        value: number; // percentage
        direction: 'up' | 'down' | 'neutral';
    };
    icon?: any;
}

export default function MetricCard({ label, value, subValue, trend, icon: Icon }: MetricCardProps) {
    const trendColor = trend?.direction === 'up' ? 'text-green-600' : trend?.direction === 'down' ? 'text-red-600' : 'text-gray-500';
    const TrendIcon = trend?.direction === 'up' ? TrendingUp : trend?.direction === 'down' ? TrendingDown : Minus;

    return (
        <Card>
            <CardContent className="p-6">
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">{label}</p>
                    {Icon && <Icon className="w-4 h-4 text-gray-400" />}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold text-gray-900">{value}</span>
                    {subValue && <span className="text-sm text-gray-500">{subValue}</span>}
                </div>
                {trend && (
                    <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trendColor}`}>
                        <TrendIcon className="w-3 h-3" />
                        <span>{Math.abs(trend.value)}%</span>
                        <span className="text-gray-500 font-normal ml-1">vs previous period</span>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
