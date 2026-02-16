export type BannerSizePreset = {
    id: string;
    ratio: string;
    width: number;
    height: number;
    label: string;
    description: string;
    group: 'meta' | 'instagram' | 'display' | 'other';
    defaultSelected: boolean;
};

export const BANNER_SIZE_PRESETS: BannerSizePreset[] = [
    // META ADS (Primary)
    {
        id: 'meta-square',
        ratio: '1:1',
        width: 1080,
        height: 1080,
        label: '1:1 Square',
        description: 'Meta Feed, IG Feed',
        group: 'meta',
        defaultSelected: true
    },
    {
        id: 'meta-story',
        ratio: '9:16',
        width: 1080,
        height: 1920,
        label: '9:16 Vertical',
        description: 'Stories, Reels, TikTok',
        group: 'meta',
        defaultSelected: true
    },
    {
        id: 'meta-link',
        ratio: '1.91:1',
        width: 1200,
        height: 628,
        label: '1.91:1 Landscape',
        description: 'Link Ads, Marketplace',
        group: 'meta',
        defaultSelected: true
    },

    // INSTAGRAM
    {
        id: 'ig-portrait',
        ratio: '4:5',
        width: 1080,
        height: 1350,
        label: '4:5 Portrait',
        description: 'IG Feed (best engagement)',
        group: 'instagram',
        defaultSelected: false
    },

    // DISPLAY / OTHER
    {
        id: 'display-landscape',
        ratio: '16:9',
        width: 1920,
        height: 1080,
        label: '16:9 Wide',
        description: 'YouTube, Display Ads',
        group: 'display',
        defaultSelected: false
    },
    {
        id: 'pinterest',
        ratio: '2:3',
        width: 1080,
        height: 1620,
        label: '2:3 Tall',
        description: 'Pinterest Pins',
        group: 'other',
        defaultSelected: false
    }
];

export const SIZE_GROUPS = {
    meta: { label: 'Meta Ads', icon: 'Facebook' },
    instagram: { label: 'Instagram', icon: 'Instagram' },
    display: { label: 'Display & Video', icon: 'Monitor' },
    other: { label: 'Other Platforms', icon: 'MoreHorizontal' }
};
