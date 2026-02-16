import React from 'react';
import { KeyMetrics } from '@/types';
import { DollarSign, MousePointer2, Target, BarChart3, Eye, Percent } from 'lucide-react';

interface MetricGridProps {
    metrics: KeyMetrics;
}

export const MetricGrid: React.FC<MetricGridProps> = ({ metrics }) => {
    const items = [
        {
            label: 'Total Spend',
            value: metrics.spend,
            prefix: '€',
            icon: DollarSign
        },
        {
            label: 'Results',
            value: metrics.conversions,
            icon: Target
        },
        {
            label: 'Blended CPA',
            value: metrics.cpa,
            prefix: '€',
            icon: BarChart3
        },
        {
            label: 'CTR',
            value: metrics.ctr,
            suffix: '%',
            icon: MousePointer2
        },
        {
            label: 'CPM',
            value: metrics.cpm,
            prefix: '€',
            icon: Eye
        },
        {
            label: 'CPC',
            value: metrics.cpc,
            prefix: '€',
            icon: Percent
        }
    ];

    const formatValue = (val: string | number | undefined, prefix = '', suffix = '') => {
        if (val === undefined || val === null) return '-';
        const num = typeof val === 'string' ? parseFloat(val) : val;
        if (isNaN(num)) return val;

        // Format large numbers
        if (num > 1000 && !suffix) {
            return prefix + num.toLocaleString() + suffix;
        }

        return prefix + num + suffix;
    };

    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {items.map((item, idx) => (
                <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex flex-col justify-between h-32 hover:shadow-md transition-shadow">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                        {item.label}
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                        {formatValue(item.value, item.prefix, item.suffix)}
                    </div>
                </div>
            ))}
        </div>
    );
};
