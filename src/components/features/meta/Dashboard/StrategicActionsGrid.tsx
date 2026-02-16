
import React, { useMemo } from 'react';
import { StrategicActionCard } from './StrategicActionCard';
import { TrendingUp, ShieldAlert, ListChecks } from 'lucide-react';

interface StrategicActionsGridProps {
    strategicGrid: Array<{
        category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
        title: string;
        confidence: 'High' | 'Medium' | 'Low';
        projected_impact?: string;
        impact?: string;
        observation: string;
        conclusion: string;
        recommendation: string;
        chart_config?: any;
        executable_action_ids?: string[];
    }>;
    onViewExecutionDetails: (actionIds: string[], strategicIndex: number) => void;
}

export function StrategicActionsGrid({
    strategicGrid,
    onViewExecutionDetails
}: StrategicActionsGridProps) {

    const groupedByCategory = useMemo(() => {
        return {
            'Performance Drivers': strategicGrid.filter(i => i.category === 'Performance Drivers'),
            'Watch-outs': strategicGrid.filter(i => i.category === 'Watch-outs'),
            'Opportunities': strategicGrid.filter(i => i.category === 'Opportunities'),
        };
    }, [strategicGrid]);

    const getCategoryIcon = (category: string) => {
        switch (category) {
            case 'Performance Drivers': return <TrendingUp className="w-5 h-5 text-emerald-600" />;
            case 'Watch-outs': return <ShieldAlert className="w-5 h-5 text-amber-600" />;
            case 'Opportunities': return <ListChecks className="w-5 h-5 text-indigo-600" />;
            default: return null;
        }
    };

    const getCategoryColor = (category: string) => {
        switch (category) {
            case 'Performance Drivers': return 'bg-emerald-100 text-emerald-600';
            case 'Watch-outs': return 'bg-amber-100 text-amber-600';
            case 'Opportunities': return 'bg-indigo-100 text-indigo-600';
            default: return 'bg-slate-100 text-slate-600';
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {(Object.entries(groupedByCategory) as [keyof typeof groupedByCategory, typeof strategicGrid][]).map(([category, items]) => (
                <div key={category} className={`animate-in fade-in slide-in-from-bottom-4 duration-500 ${items.length === 0 ? 'opacity-50' : ''}`}>
                    <div className="flex items-center gap-3 mb-6">
                        <div className={`p-2 rounded-xl ${getCategoryColor(category)}`}>
                            {getCategoryIcon(category)}
                        </div>
                        <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                            {category}
                            <span className="text-sm font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                {items.length}
                            </span>
                        </h3>
                    </div>

                    <div className="flex flex-col gap-6">
                        {items.length > 0 ? items.slice(0, 3).map((item, idx) => {
                            const originalIndex = strategicGrid.indexOf(item);
                            return (
                                <StrategicActionCard
                                    key={`${category}-${idx}`}
                                    item={item}
                                    index={originalIndex}
                                    onViewExecutionDetails={(actionIds) =>
                                        onViewExecutionDetails(actionIds, originalIndex)
                                    }
                                />
                            );
                        }) : (
                            <div className="p-6 rounded-3xl border border-dashed border-slate-200 bg-slate-50 text-center">
                                <p className="text-sm text-slate-400 font-medium">No {category.toLowerCase()} found</p>
                            </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
