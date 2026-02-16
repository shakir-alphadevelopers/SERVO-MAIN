import React from 'react';

interface StatusBadgeProps {
    status: 'active' | 'paused' | 'ended';
    size?: 'sm' | 'md';
}

export default function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
    const config = {
        active: { label: 'Active', color: 'bg-green-100 text-green-700', dot: '🟢' },
        paused: { label: 'Paused', color: 'bg-yellow-100 text-yellow-700', dot: '🟡' },
        ended: { label: 'Ended', color: 'bg-gray-100 text-gray-700', dot: '⚫' }
    }[status];

    const sizeClasses = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1';

    return (
        <span className={`inline-flex items-center gap-1 rounded-full font-medium ${config.color} ${sizeClasses}`}>
            <span className="text-xs">{config.dot}</span>
            {config.label}
        </span>
    );
}
