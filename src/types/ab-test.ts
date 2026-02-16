export interface ABTest {
    id: string;
    workspaceId: string;
    campaignId?: string;

    // Basic Info
    name: string;
    description?: string;

    // Test Configuration
    variants: {
        variantA: ABTestVariant;
        variantB: ABTestVariant;
    };

    metric: ABTestMetric;

    dateRange: {
        startDate: Date;
        endDate: Date;
    };

    // Status
    status: ABTestStatus;

    // Results (Phase 15)
    results?: {
        variantA: MetricData;
        variantB: MetricData;
        winner?: 'A' | 'B' | 'tie';
        confidence?: number;
    };

    // Metadata
    createdAt: Date;
    createdBy: string;
    startedAt?: Date;
    completedAt?: Date;
}

export interface ABTestVariant {
    creativeId: string;
    name: string;
    thumbnail?: string;
    dimensions?: string;  // e.g., "1200x628"
    currentPerformance?: {
        ctr?: number;
        conversions?: number;
    };
}

export enum ABTestMetric {
    CTR = 'ctr',
    CONVERSIONS = 'conversions',
    CONVERSION_RATE = 'conversion_rate',
    ENGAGEMENT = 'engagement',
    IMPRESSIONS = 'impressions',
    CPC = 'cpc',
    CPA = 'cpa',
    ROAS = 'roas',
}

export enum ABTestStatus {
    DRAFT = 'draft',
    RUNNING = 'running',
    COMPLETED = 'completed',
    CANCELLED = 'cancelled',
}

export interface MetricData {
    impressions: number;
    clicks: number;
    conversions: number;
    ctr: number;
    conversionRate: number;
    cost?: number;
    cpc?: number;
    cpa?: number;
    engagement?: number;
}

export interface CreateABTestInput {
    name: string;
    description?: string;
    campaignId?: string;
    variantAId: string;
    variantBId: string;
    metric: ABTestMetric;
    startDate: Date;
    endDate: Date;
}

export interface ABTestFilters {
    status?: ABTestStatus;
    campaignId?: string;
    search?: string;
}
