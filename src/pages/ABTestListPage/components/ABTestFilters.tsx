import React from 'react';
import { Search, Filter, X } from 'lucide-react';
import { ABTestFilters as Filters, ABTestStatus } from '@/types';
import { STATUS_LABELS } from '@/constants/ab-tests';

interface Props {
    filters: Filters;
    onChange: (filters: Filters) => void;
    hasActiveFilters: boolean;
}

export default function ABTestFilters({ filters, onChange, hasActiveFilters }: Props) {
    const handleStatusChange = (status: string) => {
        onChange({
            ...filters,
            status: status === 'all' ? undefined : (status as ABTestStatus)
        });
    };

    const clearFilters = () => {
        onChange({});
    };

    return (
        <div className="ab-test-filters">
            <div className="search-bar">
                <Search size={16} />
                <input
                    type="text"
                    placeholder="Search tests..."
                    value={filters.search || ''}
                    onChange={e => onChange({ ...filters, search: e.target.value })}
                />
            </div>

            <div className="filter-group">
                <select
                    value={filters.status || 'all'}
                    onChange={e => handleStatusChange(e.target.value)}
                >
                    <option value="all">All Statuses</option>
                    {Object.values(ABTestStatus).map(status => (
                        <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                        </option>
                    ))}
                </select>
            </div>

            {hasActiveFilters && (
                <button className="clear-btn" onClick={clearFilters}>
                    <X size={14} /> Clear
                </button>
            )}
        </div>
    );
}
