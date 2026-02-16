import React from 'react';
import { FolderPlus, SearchX } from 'lucide-react';
import './EmptyState.scss';

interface EmptyStateProps {
    hasFilters: boolean;
    onCreate?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ hasFilters, onCreate }) => {
    if (hasFilters) {
        return (
            <div className="empty-state">
                <div className="empty-state__icon-wrapper">
                    <SearchX size={48} color="#9CA3AF" />
                </div>
                <h3>No campaigns found</h3>
                <p>Try adjusting your search or filters to find what you're looking for.</p>
            </div>
        );
    }

    return (
        <div className="empty-state">
            <div className="empty-state__icon-wrapper primary">
                <FolderPlus size={48} color="#6366F1" />
            </div>
            <h3>No campaigns yet</h3>
            <p>Create your first campaign to start organizing your creative work.</p>
            {onCreate && (
                <button onClick={onCreate} className="create-btn">
                    Create Campaign
                </button>
            )}
        </div>
    );
};
