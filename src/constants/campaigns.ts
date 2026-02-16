import { CampaignStatus } from "@/types/campaign";

export const CAMPAIGN_COLORS = [
    '#6366F1', // Indigo
    '#EC4899', // Pink
    '#8B5CF6', // Purple
    '#10B981', // Green
    '#F59E0B', // Amber
    '#3B82F6', // Blue
    '#EF4444', // Red
    '#14B8A6', // Teal
];

export const STATUS_LABELS: Record<CampaignStatus, string> = {
    [CampaignStatus.DRAFT]: 'Draft',
    [CampaignStatus.ACTIVE]: 'Active',
    [CampaignStatus.REVIEW]: 'In Review',
    [CampaignStatus.COMPLETED]: 'Completed',
    [CampaignStatus.ARCHIVED]: 'Archived'
};

export const STATUS_COLORS: Record<CampaignStatus, string> = {
    [CampaignStatus.DRAFT]: '#6B7280',     // Gray
    [CampaignStatus.ACTIVE]: '#10B981',    // Green
    [CampaignStatus.REVIEW]: '#F59E0B',    // Amber
    [CampaignStatus.COMPLETED]: '#3B82F6', // Blue
    [CampaignStatus.ARCHIVED]: '#9CA3AF'   // Light Gray
};

export const CAMPAIGN_TAG_LIMIT = 10;
export const CAMPAIGN_NAME_MAX_LENGTH = 100;
export const CAMPAIGN_DESC_MAX_LENGTH = 500;
