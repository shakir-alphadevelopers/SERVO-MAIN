import { ABTestMetric, ABTestStatus } from '@/types';

export const TEST_DURATION_LIMITS = {
    MIN_DAYS: 3,
    MAX_DAYS: 90,
    RECOMMENDED_DAYS: 14
};

export const METRIC_INFO: Record<ABTestMetric, { name: string; description: string; bestFor: string; recommended?: boolean }> = {
    [ABTestMetric.CTR]: {
        name: 'Click-Through Rate (CTR)',
        description: 'Percentage of impressions that resulted in a click.',
        bestFor: 'Measuring ad appeal and engagement.',
        recommended: true
    },
    [ABTestMetric.CONVERSIONS]: {
        name: 'Conversions',
        description: 'Total number of desired actions taken (e.g. purchases, sign-ups).',
        bestFor: 'Measuring direct business impact.',
        recommended: false
    },
    [ABTestMetric.CONVERSION_RATE]: {
        name: 'Conversion Rate',
        description: 'Percentage of clicks that resulted in a conversion.',
        bestFor: 'Measuring landing page efficiency.',
        recommended: false
    },
    [ABTestMetric.ENGAGEMENT]: {
        name: 'Engagement',
        description: 'Total engagement events (likes, shares, comments).',
        bestFor: 'Brand awareness campaigns.',
        recommended: false
    },
    [ABTestMetric.IMPRESSIONS]: {
        name: 'Impressions',
        description: 'Total number of times the ad was shown.',
        bestFor: 'Reach campaigns.',
        recommended: false
    },
    [ABTestMetric.CPC]: {
        name: 'Cost Per Click (CPC)',
        description: 'Average cost for each click.',
        bestFor: 'Budget optimization.',
        recommended: false
    },
    [ABTestMetric.CPA]: {
        name: 'Cost Per Action (CPA)',
        description: 'Average cost for each conversion.',
        bestFor: 'ROI optimization.',
        recommended: false
    },
    [ABTestMetric.ROAS]: {
        name: 'Return on Ad Spend (ROAS)',
        description: 'Revenue generated for every dollar spent.',
        bestFor: 'E-commerce and sales.',
        recommended: false
    }
};

export const STATUS_LABELS: Record<ABTestStatus, string> = {
    [ABTestStatus.DRAFT]: 'Draft',
    [ABTestStatus.RUNNING]: 'Active',
    [ABTestStatus.COMPLETED]: 'Completed',
    [ABTestStatus.CANCELLED]: 'Cancelled'
};

export const STATUS_COLORS: Record<ABTestStatus, string> = {
    [ABTestStatus.DRAFT]: '#94a3b8', // Slate 400
    [ABTestStatus.RUNNING]: '#10b981', // Emerald 500
    [ABTestStatus.COMPLETED]: '#3b82f6', // Blue 500
    [ABTestStatus.CANCELLED]: '#ef4444'  // Red 500
};

export const STATUS_TRANSITIONS: Record<ABTestStatus, ABTestStatus[]> = {
    [ABTestStatus.DRAFT]: [ABTestStatus.RUNNING, ABTestStatus.CANCELLED],
    [ABTestStatus.RUNNING]: [ABTestStatus.COMPLETED, ABTestStatus.CANCELLED],
    [ABTestStatus.COMPLETED]: [], // Terminal state
    [ABTestStatus.CANCELLED]: []  // Terminal state
};
