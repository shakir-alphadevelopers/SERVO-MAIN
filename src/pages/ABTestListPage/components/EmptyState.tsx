import React from 'react';
import { Plus } from 'lucide-react';

interface Props {
    onCreateTest?: () => void;
    onClearFilters?: () => void;
    variant?: 'no-data' | 'no-results';
}

export default function EmptyState({ onCreateTest, onClearFilters, variant = 'no-data' }: Props) {
    if (variant === 'no-results') {
        return (
            <div className="empty-state">
                <div className="empty-icon">🔍</div>
                <h3>No tests found</h3>
                <p>Try adjusting your search or filters</p>
                <button className="btn-secondary" onClick={onClearFilters}>
                    Clear Filters
                </button>
            </div>
        );
    }

    return (
        <div className="empty-state">
            <div className="empty-icon">🧪</div>
            <h3>Start your first A/B Test</h3>
            <p>Compare creatives to find what works best for your audience.</p>
            {onCreateTest && (
                <button className="btn-primary" onClick={onCreateTest}>
                    <Plus size={16} />
                    Create New Test
                </button>
            )}
        </div>
    );
}
