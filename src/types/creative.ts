export interface Creative {
    id: string;
    workspaceId: string;
    name: string;
    thumbnail: string; // URL
    type: 'image' | 'video';
    dimensions?: string; // "1080x1080"
    size?: number; // bytes
    mimeType?: string;

    // Metadata
    createdAt: Date;
    updatedAt?: Date;
    createdBy?: string;

    // Performance (optional snapshot)
    performance?: {
        ctr?: number;
        conversions?: number;
        impressions?: number;
        clicks?: number;
        spend?: number;
    };

    // AI / Context
    tags?: string[];
    aiDescription?: string;
}
