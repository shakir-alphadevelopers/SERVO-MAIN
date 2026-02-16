import React from 'react';
import { Badge, Button } from '@/components/shared/ui/UIComponents';
import { DownloadAllButton } from './DownloadAllButton';
import { Edit, Trash2, Calendar, Tag } from 'lucide-react';
import { BannerSetWithBanners } from '@/services/storage/types';

interface SetHeaderProps {
    set: BannerSetWithBanners;
}

export function SetHeader({ set }: SetHeaderProps) {
    const handleEdit = () => {
        // Phase 10: Open edit modal
        console.log("Edit clicked");
    };

    const handleDelete = () => {
        // Phase 10: Confirm and delete
        console.log("Delete clicked");
    };

    return (
        <div className="bg-white border rounded-lg p-6">
            {/* Name and Banner Count */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        {set.name}
                    </h1>
                    <p className="text-gray-600">
                        {set.banner_count} {set.banner_count === 1 ? 'banner' : 'banners'}
                    </p>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                    <DownloadAllButton set={set} />

                    <Button variant="outline" size="sm" onClick={handleEdit}>
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                    </Button>

                    <Button variant="ghost" size="sm" onClick={handleDelete} className="text-red-500 hover:text-red-600 hover:bg-red-50">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                    </Button>
                </div>
            </div>

            {/* Description */}
            {set.description && (
                <p className="text-gray-700 mb-4">
                    {set.description}
                </p>
            )}

            {/* Metadata */}
            <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                {/* Created Date */}
                <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    <span>Created {formatDate(set.created_at)}</span>
                </div>

                {/* Tags */}
                {set.tags && set.tags.length > 0 && (
                    <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4" />
                        <div className="flex gap-2">
                            {set.tags.map((tag) => (
                                <Badge key={tag} variant="default">
                                    {tag}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// Helper
function formatDate(isoString: string): string {
    try {
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
    } catch (e) {
        return isoString;
    }
}
