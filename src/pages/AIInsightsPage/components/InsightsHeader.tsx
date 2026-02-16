
import React from 'react';
import { RefreshCw, Download, Filter } from 'lucide-react';

interface Props {
    filter: 'all' | 'ab_only' | 'winners';
    onFilterChange: (filter: 'all' | 'ab_only' | 'winners') => void;
    onRefresh: () => void;
    refreshing: boolean;
    lastUpdated: string;
    creativeCount: number;
}

export default function InsightsHeader({
    filter,
    onFilterChange,
    onRefresh,
    refreshing,
    lastUpdated,
    creativeCount
}: Props) {

    const formattedDate = new Date(lastUpdated).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    return (
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">AI Creative Insights</h1>
                <p className="text-slate-500 text-sm mt-1">
                    Based on {creativeCount} tested creatives • Last updated {formattedDate}
                </p>
            </div>

            <div className="flex items-center gap-3">
                {/* Filter Dropdown (Simplified) */}
                <div className="relative">
                    <select
                        value={filter}
                        onChange={(e) => onFilterChange(e.target.value as any)}
                        className="appearance-none bg-white border border-slate-200 rounded-lg px-4 py-2 pr-8 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="all">All Data</option>
                        <option value="ab_only">A/B Tests Only</option>
                        <option value="winners">Winners Only</option>
                    </select>
                    <Filter className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                    <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                    {refreshing ? 'Analyzing...' : 'Refresh Analysis'}
                </button>

                <button className="p-2 text-slate-400 hover:text-slate-600 transition-colors" title="Export Report">
                    <Download className="w-5 h-5" />
                </button>
            </div>
        </div>
    );
}
