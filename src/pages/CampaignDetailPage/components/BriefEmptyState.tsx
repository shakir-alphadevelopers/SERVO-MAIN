import React from 'react';

export default function BriefEmptyState() {
    return (
        <div className="empty-state" style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
            <div className="icon" style={{ fontSize: '24px', marginBottom: '8px' }}>Checking...</div>
            <h3>No briefs uploaded yet</h3>
            <p>Documents you upload will appear here.</p>
        </div>
    );
}
