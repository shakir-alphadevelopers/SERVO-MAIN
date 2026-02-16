import React from 'react';
import './EmptyState.scss'; // Share styles

export const LoadingState: React.FC = () => {
    return (
        <div className="loading-grid">
            {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="skeleton-card">
                    <div className="skeleton-card__thumbnail" />
                    <div className="skeleton-card__content">
                        <div className="skeleton-card__line medium" style={{ height: 24, marginBottom: 8 }} />
                        <div className="skeleton-card__line long" />
                        <div className="skeleton-card__line short" />
                        <div className="skeleton-card__tags">
                            <div className="tag" />
                            <div className="tag" />
                        </div>
                        <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid #f3f4f6' }}>
                            <div className="skeleton-card__line short" style={{ marginLeft: 'auto' }} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};
