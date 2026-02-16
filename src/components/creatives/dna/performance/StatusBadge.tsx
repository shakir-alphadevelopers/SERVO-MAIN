import React from 'react';
import { Badge } from '@/components/shared/ui/UIComponents';

interface StatusBadgeProps {
    status: 'winning' | 'testing' | 'losing';
    size?: 'sm' | 'md' | 'lg';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
    const config = {
        winning: {
            icon: '🏆',
            label: 'Winning',
            className: 'bg-emerald-500 text-white border-emerald-600'
        },
        testing: {
            icon: '⚡',
            label: 'Testing',
            className: 'bg-amber-500 text-white border-amber-600'
        },
        losing: {
            icon: '📉',
            label: 'Losing',
            className: 'bg-rose-500 text-white border-rose-600'
        }
    };

    const sizeClasses = {
        sm: 'text-xs px-2 py-1',
        md: 'text-sm px-3 py-1.5',
        lg: 'text-base px-4 py-2'
    };

    const mapStatusToVariant = (status: 'winning' | 'testing' | 'losing') => {
        switch (status) {
            case 'winning': return 'success';
            case 'testing': return 'warning';
            case 'losing': return 'danger';
            default: return 'default';
        }
    };

    const statusConfig = config[status] || config.losing;

    return (
        <Badge variant={mapStatusToVariant(status)} size={size}>
            <span className="mr-1.5">{statusConfig.icon}</span>
            {statusConfig.label}
        </Badge>
    );
}
