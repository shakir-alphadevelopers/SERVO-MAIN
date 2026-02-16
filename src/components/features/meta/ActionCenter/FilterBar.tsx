// src/components/features/meta/ActionCenter/FilterBar.tsx
// Severity filter, search, and select all controls

import React from 'react';
import { Search, Filter, CheckSquare, Square } from 'lucide-react';

type SeverityFilter = 'all' | 'critical' | 'warning' | 'opportunity';

interface FilterBarProps {
    severityFilter: SeverityFilter;
    searchQuery: string;
    totalActions: number;
    selectedCount: number;
    onSeverityChange: (filter: SeverityFilter) => void;
    onSearchChange: (query: string) => void;
    onSelectAll: () => void;
    onDeselectAll: () => void;
}

const SEVERITY_OPTIONS: { value: SeverityFilter; label: string; color: string }[] = [
    { value: 'all', label: 'All', color: 'text-slate-700' },
    { value: 'critical', label: '🔴 Critical', color: 'text-red-600' },
    { value: 'warning', label: '🟡 Warning', color: 'text-orange-600' },
    { value: 'opportunity', label: '🟢 Opportunity', color: 'text-green-600' }
];

export function FilterBar({
    severityFilter,
    searchQuery,
    totalActions,
    selectedCount,
    onSeverityChange,
    onSearchChange,
    onSelectAll,
    onDeselectAll
}: FilterBarProps) {
    const allSelected = selectedCount === totalActions && totalActions > 0;
    const someSelected = selectedCount > 0 && selectedCount < totalActions;

    return (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3 bg-slate-50 rounded-xl mb-4">
            {/* Severity Filter */}
            <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-400" />
                <select
                    value={severityFilter}
                    onChange={(e) => onSeverityChange(e.target.value as SeverityFilter)}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Filter by severity"
                >
                    {SEVERITY_OPTIONS.map(opt => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            </div>

            {/* Search */}
            <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search ads..."
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    aria-label="Search ads"
                />
            </div>

            {/* Select All / Deselect All */}
            <div className="flex items-center gap-2">
                <button
                    onClick={allSelected ? onDeselectAll : onSelectAll}
                    className={`
                        flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium
                        transition-colors
                        ${allSelected || someSelected
                            ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }
                    `}
                    aria-label={allSelected ? 'Deselect all' : 'Select all'}
                >
                    {allSelected ? (
                        <CheckSquare className="w-4 h-4" />
                    ) : (
                        <Square className="w-4 h-4" />
                    )}
                    <span>
                        {allSelected ? 'Deselect All' : someSelected ? `${selectedCount} Selected` : `Select All (${totalActions})`}
                    </span>
                </button>
            </div>
        </div>
    );
}

export default FilterBar;
