import React from 'react';
import { DeepInsight } from '@/types';
import { InsightCard } from './InsightCard';
import { Zap, AlertTriangle, Lightbulb } from 'lucide-react';

interface InsightBoardProps {
    insights: DeepInsight[];
    onInsightClick: (insight: DeepInsight) => void;
}

export const InsightBoard: React.FC<InsightBoardProps> = ({ insights, onInsightClick }) => {
    // Defensive: ensure insights is always an array
    const safeInsights = Array.isArray(insights) ? insights : [];

    const drivers = safeInsights.filter(i => i.insightType === 'DRIVER');
    const risks = safeInsights.filter(i => i.insightType === 'RISK');
    const opportunities = safeInsights.filter(i => i.insightType === 'OPPORTUNITY');

    const Column = ({ title, icon, items, type }: any) => (
        <div className="flex-1 min-w-[300px]">
            <div className="flex items-center gap-3 mb-6">
                <div className={`p-2 rounded-xl ${type === 'DRIVER' ? 'bg-emerald-100 text-emerald-600' :
                    type === 'RISK' ? 'bg-amber-100 text-amber-600' : 'bg-indigo-100 text-indigo-600'
                    }`}>
                    {icon}
                </div>
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">{title}</h3>
            </div>
            <div className="space-y-4">
                {items.map((insight: DeepInsight, idx: number) => (
                    <InsightCard
                        key={insight.id || idx}
                        insight={insight}
                        index={idx}
                        onClick={() => onInsightClick(insight)}
                    />
                ))}
                {items.length === 0 && (
                    <div className="p-8 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                        <p className="text-slate-400 text-sm font-medium">No items found in this category.</p>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col lg:flex-row gap-8">
            <Column
                title="Performance Drivers"
                icon={<Zap className="w-4 h-4" />}
                items={drivers}
                type="DRIVER"
            />
            <Column
                title="Watch-outs & Risks"
                icon={<AlertTriangle className="w-4 h-4" />}
                items={risks}
                type="RISK"
            />
            <Column
                title="Strategic Actions"
                icon={<Lightbulb className="w-4 h-4" />}
                items={opportunities}
                type="OPPORTUNITY"
            />
        </div>
    );
};
