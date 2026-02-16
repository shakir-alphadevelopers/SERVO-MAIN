import React from 'react';
import type { AdPlatform } from '@/services/storage/types';

interface PlatformBadgeProps {
    platform: AdPlatform;
    size?: 'sm' | 'md' | 'lg';
}

export default function PlatformBadge({ platform, size = 'md' }: PlatformBadgeProps) {
    const config = {
        meta: { label: 'Meta', color: 'bg-blue-100 text-blue-700', icon: '📘' },
        google: { label: 'Google', color: 'bg-red-100 text-red-700', icon: '🔍' },
        tiktok: { label: 'TikTok', color: 'bg-pink-100 text-pink-700', icon: '🎵' },
        linkedin: { label: 'LinkedIn', color: 'bg-blue-100 text-blue-700', icon: '💼' }
    }[platform];

    const sizeClasses = {
        sm: 'text-xs px-2 py-0.5',
        md: 'text-sm px-2.5 py-1',
        lg: 'text-base px-3 py-1.5'
    }[size];

    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full font-medium ${config.color} ${sizeClasses}`}>
            <span>{config.icon}</span>
            {config.label}
        </span>
    );
}
