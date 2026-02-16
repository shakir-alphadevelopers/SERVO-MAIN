import React from 'react';
import MetricCard from '@/components/ui/MetricCard';
import { DollarSign, MousePointer2, ShoppingCart, TrendingUp } from 'lucide-react';
import type { PerformanceMetrics } from '@/services/storage/types';

interface SummaryCardsProps {
    performance: PerformanceMetrics;
}

export default function SummaryCards({ performance }: SummaryCardsProps) {
    const roas = performance.roas || 0;
    const spend = performance.total_spend || 0;
    const conversions = performance.conversions || 0;
    const ctr = performance.ctr || 0;
    const cpa = performance.cpa || 0;

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
                label="Total Spend"
                value={`$${(performance.total_spend || 0).toLocaleString()}`}
                icon={DollarSign}
            />
            <MetricCard
                label="ROAS"
                value={`${roas.toFixed(2)}x`}
                icon={TrendingUp}
                trend={{ value: 12, direction: 'up' }} // Dummy trend for now as we don't have historical comparison yet
            />
            <MetricCard
                label="Conversions"
                value={conversions.toString()}
                subValue={`Cost per: $${cpa.toFixed(2)}`}
                icon={ShoppingCart}
            />
            <MetricCard
                label="CTR"
                value={`${ctr.toFixed(2)}%`}
                icon={MousePointer2}
            />
        </div>
    );
}
