import React from 'react';
import { Card } from '@/components/ui/card';
import type { AdPlatform } from '@/services/storage/types';

interface PlatformSelectorProps {
    onSelect: (platform: AdPlatform) => void;
}

const platforms: Array<{
    id: AdPlatform;
    name: string;
    description: string;
    icon: string;
    color: string;
}> = [
        {
            id: 'meta',
            name: 'Meta',
            description: 'Facebook & Instagram Ads',
            icon: '📘',
            color: 'bg-blue-50 hover:bg-blue-100 border-blue-200'
        },
        {
            id: 'google',
            name: 'Google Ads',
            description: 'Search, Display & Performance Max',
            icon: '🔍',
            color: 'bg-red-50 hover:bg-red-100 border-red-200'
        },
        {
            id: 'tiktok',
            name: 'TikTok',
            description: 'TikTok Ads & Smart+',
            icon: '🎵',
            color: 'bg-pink-50 hover:bg-pink-100 border-pink-200'
        },
        {
            id: 'linkedin',
            name: 'LinkedIn',
            description: 'Sponsored Content & Lead Gen',
            icon: '💼',
            color: 'bg-blue-50 hover:bg-blue-100 border-blue-200'
        }
    ];

export default function PlatformSelector({ onSelect }: PlatformSelectorProps) {
    return (
        <div className="space-y-4">
            <p className="text-sm text-gray-600">
                Select the advertising platform you want to import campaigns from
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {platforms.map(platform => (
                    <Card
                        key={platform.id}
                        className={`cursor-pointer transition-all border-2 ${platform.color}`}
                        onClick={() => onSelect(platform.id)}
                    >
                        <div className="p-6">
                            <div className="text-4xl mb-3">{platform.icon}</div>
                            <h3 className="text-lg font-semibold mb-1">
                                {platform.name}
                            </h3>
                            <p className="text-sm text-gray-600">
                                {platform.description}
                            </p>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
}
