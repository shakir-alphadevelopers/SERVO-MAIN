import React, { useState, useEffect } from 'react';
import { Search, Filter, Grid, List as ListIcon } from 'lucide-react';
import { CampaignStatus, CampaignFilters as FilterType } from '@/types/campaign';
import { STATUS_LABELS } from '@/constants/campaigns';
import './CampaignFilters.scss';

interface CampaignFiltersProps {
    onFilterChange: (filters: Partial<FilterType>) => void;
    onViewChange: (view: 'grid' | 'list') => void;
    currentView: 'grid' | 'list';
    availableTags: string[]; // For tag suggestions
}

export const CampaignFilters: React.FC<CampaignFiltersProps> = ({
    onFilterChange,
    onViewChange,
    currentView,
    availableTags
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [status, setStatus] = useState<CampaignStatus | ''>('');

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            onFilterChange({ search: searchTerm });
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm, onFilterChange]);

    const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newStatus = e.target.value as CampaignStatus | '';
        setStatus(newStatus);
        onFilterChange({ status: newStatus || undefined });
    };

    return (
        <div className="campaign-filters">
            {/* Search Bar */}
            <div className="campaign-filters__search">
                <Search className="search-icon" size={20} />
                <input
                    type="text"
                    placeholder="Search campaigns..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />
            </div>

            {/* Filters Group */}
            <div className="campaign-filters__group">
                <div className="filter-item">
                    <Filter size={16} className="filter-icon" />
                    <select
                        value={status}
                        onChange={handleStatusChange}
                        className="filter-select"
                        aria-label="Filter by status"
                    >
                        <option value="">All Statuses</option>
                        {Object.entries(STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                        ))}
                    </select>
                </div>

                {/* View Toggle */}
                <div className="view-toggle">
                    <button
                        className={`toggle-btn ${currentView === 'grid' ? 'active' : ''}`}
                        onClick={() => onViewChange('grid')}
                        aria-label="Grid view"
                    >
                        <Grid size={18} />
                    </button>
                    <button
                        className={`toggle-btn ${currentView === 'list' ? 'active' : ''}`}
                        onClick={() => onViewChange('list')}
                        aria-label="List view"
                    >
                        <ListIcon size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};
