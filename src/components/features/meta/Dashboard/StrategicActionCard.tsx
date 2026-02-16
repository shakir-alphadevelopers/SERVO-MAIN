
import React from 'react';
import {
    SignalHigh,
    SignalMedium,
    SignalLow,
    BarChart3,
    TrendingUp,
    ShieldAlert,
    ListChecks,
    ChevronRight
} from 'lucide-react';
import {
    PieChart,
    Pie,
    Cell,
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts';

interface StrategicActionCardProps {
    item: {
        category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
        title: string;
        confidence: 'High' | 'Medium' | 'Low';
        projected_impact?: string;
        impact?: string; // Fallback
        observation: string;
        conclusion: string;
        recommendation: string;
        chart_config?: {
            type: 'pie' | 'bar' | 'line';
            title: string;
            xAxisLabel?: string;
            yAxisLabel?: string;
            data: Array<{ name: string; value: number; color?: string }>;
        };
        executable_action_ids?: string[];  // Links to Action Center
    };
    index: number;  // Position in strategic_grid array
    onViewExecutionDetails: (actionIds: string[]) => void;
}

export const StrategicActionCard: React.FC<StrategicActionCardProps> = ({ item, index, onViewExecutionDetails }) => {
    const config = {
        'Performance Drivers': {
            borderColor: 'border-emerald-100',
            priorityBg: 'bg-emerald-100',
            priorityText: 'text-emerald-700',
            icon: TrendingUp
        },
        'Watch-outs': {
            borderColor: 'border-amber-100',
            priorityBg: 'bg-amber-100',
            priorityText: 'text-amber-700',
            icon: ShieldAlert
        },
        'Opportunities': {
            borderColor: 'border-indigo-100',
            priorityBg: 'bg-indigo-100',
            priorityText: 'text-indigo-700',
            icon: ListChecks
        }
    }[item.category || 'Performance Drivers']; // Fallback to Performance Drivers if undefined

    const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

    // Visual Weight for High Impact
    const impactText = item.projected_impact || item.impact;
    const isHighImpact = impactText && (
        impactText.includes('High') ||
        impactText.includes('Strong') ||
        impactText.includes('+15') ||
        impactText.includes('+20')
    );

    const containerClasses = `group cursor-pointer liquid-glass-premium rounded-3xl p-6 border-2 shadow-sm hover-shine hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 relative overflow-hidden bg-white/50 h-full flex flex-col active:scale-[0.98] ${isHighImpact ? `border-l-4 ${config.borderColor.replace('border-', 'border-l-')}` : config.borderColor}`;



    const handleCardClick = () => {
        if (item.executable_action_ids?.length) {
            onViewExecutionDetails(item.executable_action_ids);
        } else {
            // Even if no actions, we might want to show details (Deep Insight view)
            // But strict signature requires string[]
            onViewExecutionDetails([]);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className={containerClasses}
        >
            <div className="flex justify-between items-start mb-4">
                {/* Confidence Signal */}
                <div className="flex items-center gap-2">
                    {item.confidence === 'High' ? <SignalHigh className="w-4 h-4 text-emerald-500" /> :
                        item.confidence === 'Medium' ? <SignalMedium className="w-4 h-4 text-amber-500" /> :
                            <SignalLow className="w-4 h-4 text-slate-400" />
                    }
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                        {item.confidence} Confidence
                    </span>
                </div>

                {/* Impact Badge */}
                {impactText && (
                    <div className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide ${config.priorityBg} ${config.priorityText}`}>
                        {impactText}
                    </div>
                )}
            </div>

            <h4 className="font-bold text-lg text-slate-900 leading-tight mb-4 min-h-[3.5rem] line-clamp-2">
                {item.title}
            </h4>

            {/* Chart Removed from Card Preview - Only available in Detail View */}

            {/* Observation Preview */}
            <div className="text-sm text-slate-600 my-4 flex-1 space-y-4 overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start gap-1 sm:gap-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider min-w-[90px] mt-0.5">Observation</span>
                    <p className="text-xs leading-relaxed text-slate-700">{item.observation}</p>
                </div>
                <div className="flex flex-col sm:flex-row items-start gap-1 sm:gap-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider min-w-[90px] mt-0.5">Conclusion</span>
                    <p className="text-xs leading-relaxed font-medium text-slate-800">{item.conclusion}</p>
                </div>
                {item.recommendation && (
                    <div className="flex flex-col sm:flex-row items-start gap-1 sm:gap-3 pt-2 border-t border-slate-50">
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider min-w-[90px] mt-0.5">Action</span>
                        <p className="text-xs leading-relaxed font-bold text-indigo-900">{item.recommendation}</p>
                    </div>
                )}
            </div>

            {/* Footer Block - VIEW EXECUTION DETAILS */}
            <div className="mt-auto pt-4 border-t border-slate-100">
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onViewExecutionDetails(item.executable_action_ids || []);
                    }}
                    className={`
            w-full flex items-center justify-between px-4 py-3 rounded-xl font-bold text-sm transition-all
            bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900
            ${item.executable_action_ids?.length ? 'border-2 border-indigo-100 bg-indigo-50 text-indigo-700 hover:bg-indigo-100' : ''}
          `}
                >
                    <span className="flex items-center gap-2">
                        {item.executable_action_ids?.length ? 'View Execution Details' : 'View Opportunity'}
                        {item.executable_action_ids && item.executable_action_ids.length > 0 && (
                            <span className="bg-white/20 px-2 py-0.5 rounded-md text-xs backdrop-blur-sm">
                                {item.executable_action_ids.length}
                            </span>
                        )}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
};
