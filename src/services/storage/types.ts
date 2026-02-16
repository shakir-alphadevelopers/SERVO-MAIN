// Phase 3: Brand Assets
export interface BrandColorPalette {
    primary: string;
    secondary: string;
    accent?: string;
    [key: string]: string | undefined;
}

// Phase 3: Creative Sets
// Phase 3: Creative Sets - Updated Phase 8
export interface BannerSet {
    id: string;
    name: string;
    description: string;
    tags: string[];
    banner_ids: string[];
    banner_count: number;
    banners?: any[];
    created_at: string;
    updated_at: string;
}

export interface BannerSetWithBanners extends BannerSet {
    banners: CreativeDNA[];
}

export interface SizeClassification {
    tier: 1 | 2 | 3;
    category: 'display' | 'social' | 'google' | 'video' | 'custom';
    name: string;
    badge_color: string;
    note?: string;
    warning?: string;
}

export interface BrandBookMinimal {
    version: string;
    logo_url: string;
    primary_color?: string; // Optional for now
    created_at: string;
}

export interface CreativeMetadataMinimal {
    id: string;
    type: 'banner' | 'ad' | 'image'; // Added image
    uploaded_at: string;
    file_url?: string; // Optional or deprecated? Should check usage. keeping optional
    url?: string; // Some places might use url
    image_url?: string; // Stored direct URL (optional)
    storage_path?: string; // Firebase Storage path (for secure/fresh access)
    dimensions: {
        width: number;
        height: number;
        aspect_ratio?: string;
        format?: string;
    };
    file_size?: number; // Bytes
    content_type?: string; // MIME type
}

// Phase 3: Creative DNA (Extended Metadata)
export interface CreativeDNA extends CreativeMetadataMinimal {
    source: 'ai_generated' | 'user_upload';

    // Phase 8: Set Link
    set_id?: string;
    size_classification?: SizeClassification;

    // Visual DNA
    visual_dna?: {
        dominant_colors: string[];
        color_distribution?: Record<string, number>;
        composition: 'center_focused' | 'rule_of_thirds' | 'asymmetric' | 'minimal' | string; // Allow string fallback
        style: 'minimal' | 'bold' | 'elegant' | 'playful' | 'professional' | string;
        text_ratio: number;
        faces_detected: number;
        emotion?: 'happy' | 'serious' | 'neutral' | 'excited' | string;
    };

    // AI Parameters (if AI-generated)
    ai_params?: {
        model: string;
        prompt: string;
        settings: Record<string, any>;
        generation_time: number;
    };

    // Performance Data
    performance?: {
        impressions: number;
        clicks: number;
        ctr: number;
        conversions: number;
        conversion_rate: number;
        status: 'winning' | 'testing' | 'losing' | 'draft';
        last_updated?: string;
        spend?: number;
        revenue?: number;
        roas?: number;
    };

    // Content Tags
    content_tags?: {
        product?: string;
        audience?: string;
        tone: string;
        cta?: string;
        theme?: string;
        keywords: string[];
    };

    // Brand Compliance
    brand_compliance?: {
        uses_brand_colors: boolean;
        uses_brand_fonts: boolean;
        logo_present: boolean;
        compliance_score: number;
    };
}

// Phase 4: AI Insights
export interface AIInsights {
    total_winning_creatives: number;
    avg_ctr: number;
    top_colors: Array<{ color: string; frequency: number }>;
    top_compositions: Array<{ composition: string; frequency: number }>;
    top_styles: Array<{ style: string; frequency: number }>;
    top_keywords: Array<{ keyword: string; frequency: number }>;
    best_tone: Array<{ tone: string; frequency: number }>;
    generated_at: string;
}

// Phase 4: Campaign Management
export interface CampaignBrief {
    campaignId: string;
    briefUrl: string;
    uploadedAt: string;
    type: 'creative_brief' | 'requirements' | 'reference';
}

// Phase 4: Data Export
export interface ExportManifest {
    exportId: string;
    type: 'banners' | 'analytics' | 'campaigns' | 'full';
    created_at: string;
    download_url: string;
    file_size: number;
    itemCount?: number;
    description?: string;
}

// Phase 4: Video Metadata
export interface VideoMetadata extends CreativeDNA {
    duration?: number;
    format?: string;
    codec?: string;
}

// --- PHASE 5: COMPLETE PLATFORM ---

// 1. Integration Sync
export interface SyncStatus {
    last_sync: string;
    status: 'success' | 'failed' | 'in_progress';
    synced_items?: number;
    errors?: string[];
    updated_at: string;
}

// 2. Backup
export interface BackupMetadata {
    total_files?: number;
    total_size?: number;
    collections?: string[];
    created_at: string;
}

// 3. Brand Version
// 3. Brand Version History
export interface BrandVersion {
    id: string;
    version_number: number;
    name: string;
    description: string;
    created_at: string;
    created_by: string;
    assets: {
        logos_count: number;
        colors_count: number;
        fonts_count: number;
        guidelines_count: number;
    };
    is_current: boolean;
}

export interface VersionsManifest {
    current_version_id: string | null;
    versions: BrandVersion[];
}

import { GuidelineDocument } from '@/hooks/useBrandGuidelines';
import { FontInfo } from '@/hooks/useBrandFonts';

export interface BrandVersionDetails extends BrandVersion {
    assets_detail: {
        logos: {
            primary?: string;
            secondary?: string;
            favicon?: string;
        };
        colors?: {
            primary: string;
            secondary: string;
            accent?: string;
        };
        fonts: {
            primary?: FontInfo;
            secondary?: FontInfo;
        };
        guidelines: GuidelineDocument[];
    };
}

export interface VersionChange {
    category: 'logo' | 'color' | 'font' | 'guideline';
    field: string;
    before: any;
    after: any;
    change_type: 'added' | 'removed' | 'modified';
}

export interface VersionComparison {
    versionA: BrandVersionDetails;
    versionB: BrandVersionDetails;
    changes: VersionChange[];
    has_changes: boolean;
}

// 4. A/B Test
export interface ABTestConfig {
    test_id: string;
    name: string;
    variant_a_id: string;
    variant_b_id: string;
    metric: 'ctr' | 'conversion_rate' | 'revenue';
    start_date: string;
    end_date?: string;
    status: 'active' | 'completed' | 'paused';
}

export interface ABTestResults {
    test_id: string;
    variant_a: {
        impressions: number;
        clicks: number;
        conversions: number;
        ctr: number;
        conversion_rate: number;
    };
    variant_b: {
        impressions: number;
        clicks: number;
        conversions: number;
        ctr: number;
        conversion_rate: number;
    };
    winner?: 'a' | 'b' | 'inconclusive';
    confidence_level?: number;
    analyzed_at: string;
    analysis?: string;
    metrics?: Record<string, number>;
}

// Phase 10.1: Text Data Storage
export interface TextAnalysis {
    word_count: number;
    char_count: number;
    tone: 'urgent' | 'friendly' | 'professional' | 'playful' | 'neutral';
    sentiment: 'positive' | 'neutral' | 'negative';
    has_numbers: boolean;
    has_emoji: boolean;
    has_question: boolean;
    headline_length: number;
    cta_length: number;
}

export interface CreativeTextData {
    creative_id: string;
    text_content: {
        headline?: string;
        body_copy?: string;
        cta_text?: string;
        additional_text?: string;
    };
    text_analysis: TextAnalysis;
    created_at: string;
    updated_at: string;
}

// ============================================
// CAMPAIGN ANALYTICS - PLATFORM TYPES
// ============================================

/**
 * Supported advertising platforms
 */
export type AdPlatform = 'meta' | 'google' | 'tiktok' | 'linkedin';

/**
 * Campaign import methods
 */
export type ImportMethod = 'api' | 'csv' | 'manual';

/**
 * Platform automation levels (2026)
 */
export type AutomationLevel =
    | 'advantage_plus'  // Meta Advantage+
    | 'smart_plus'      // TikTok Smart+
    | 'pmax'            // Google Performance Max
    | 'ai_max'          // Google AI Max
    | 'manual'          // Manual campaigns
    | 'unknown';        // Cannot determine

// ============================================
// CAMPAIGN IMPORT DATA
// ============================================

/**
 * Main data structure for campaign import
 */
export interface CampaignImportData {
    platform: AdPlatform;
    method: ImportMethod;
    name: string;
    objective: string;
    budget: {
        total: number;
        daily?: number;
        currency: string;
    };
    date_range: {
        start: string;
        end: string;
    };
    status?: 'active' | 'paused' | 'ended';
    targeting: PlatformTargeting;
    creatives: CreativeAsset[];
    text_variants: PlatformTextVariants;
    performance: CampaignPerformanceData;
    automation_level?: AutomationLevel;
}

// ============================================
// CAMPAIGN STRUCTURE
// ============================================

/**
 * Platform-specific campaign hierarchy
 */
export interface CampaignStructure {
    level_1: string;  // e.g., "Campaign"
    level_2: string;  // e.g., "Ad Set" or "Ad Group"
    level_3: string;  // e.g., "Ad"
}

/**
 * Platform metadata for imported campaign
 */
export interface PlatformMetadata {
    platform: AdPlatform;
    import_date: string;
    import_method: ImportMethod;
    campaign_structure: CampaignStructure;
    automation_level?: AutomationLevel;
}

/**
 * Campaign configuration
 */
export interface CampaignConfig {
    name: string;
    objective: string;
    budget: {
        total: number;
        daily?: number;
        currency: string;
    };
    date_range: {
        start: string;
        end: string;
    };
    status: 'active' | 'paused' | 'ended';
}

// ============================================
// TARGETING STRUCTURES
// ============================================

/**
 * Platform-specific targeting configurations
 */
export interface PlatformTargeting {
    meta?: MetaTargeting;
    google?: GoogleTargeting;
    tiktok?: TikTokTargeting;
    linkedin?: LinkedInTargeting;
}

export interface MetaTargeting {
    audience_signals?: string[];
    targeting_expansion?: boolean;
    placements?: 'auto' | string[];
    locations?: string[];
    age_range?: { min: number; max: number };
    genders?: string[];
    interests?: string[];
}

export interface GoogleTargeting {
    keywords?: string[];
    match_types?: ('broad' | 'phrase' | 'exact')[];
    audience_segments?: string[];
    locations?: string[];
    negative_keywords?: string[];
}

export interface TikTokTargeting {
    auto_targeting?: boolean;
    interest_categories?: string[];
    locations?: string[];
    age_range?: { min: number; max: number };
    genders?: string[];
}

export interface LinkedInTargeting {
    job_titles?: string[];
    job_functions?: string[];
    industries?: string[];
    company_sizes?: string[];
    seniority_levels?: string[];
    locations?: string[];
}

// ============================================
// CREATIVE ASSETS
// ============================================

/**
 * Creative asset for upload
 */
export interface CreativeAsset {
    type: 'image' | 'video' | 'carousel';
    file: File;
    dimensions?: {
        width: number;
        height: number;
    };
    format?: string;
    ai_generated?: boolean;
}

/**
 * Stored creative metadata
 */
export interface CreativeMetadata {
    id: string;
    type: 'image' | 'video' | 'carousel';
    file_path: string;
    download_url: string;
    dimensions: {
        width: number;
        height: number;
    };
    format?: string;
    ai_generated: boolean;
    performance_rank: number | null;
    uploaded_at: string;
}

// ============================================
// TEXT VARIANTS
// ============================================

/**
 * Platform-specific text variants
 */
export interface PlatformTextVariants {
    meta?: MetaTextVariants;
    google?: GoogleTextVariants;
    tiktok?: TikTokTextVariants;
    linkedin?: LinkedInTextVariants;
}

export interface MetaTextVariants {
    primary_texts: string[];
    headlines: string[];
    descriptions: string[];
    cta_buttons: string[];
}

export interface GoogleTextVariants {
    headlines: string[];      // Up to 15
    descriptions: string[];   // Up to 4
    display_path?: string;
}

export interface TikTokTextVariants {
    ad_texts: string[];       // Up to 5 in Smart+
    cta_buttons: string[];
    display_name: string;
}

export interface LinkedInTextVariants {
    intro_texts?: string[];   // Sponsored Content
    headlines?: string[];
    descriptions?: string[];
    message_texts?: string[]; // Message Ads
    subject_lines?: string[]; // Message Ads
}

// ============================================
// PERFORMANCE DATA
// ============================================

/**
 * Campaign performance data structure
 */
export interface CampaignPerformanceData {
    overall: PerformanceMetrics;
    by_placement?: Record<string, PerformanceMetrics>;
    by_creative?: Record<string, PerformanceMetrics>;
    by_text_variant?: Record<string, PerformanceMetrics>;
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
    impressions?: number;
    clicks?: number;
    conversions?: number;
    total_spend?: number;
    ctr?: number;      // Click-through rate (%)
    cpc?: number;      // Cost per click
    cpa?: number;      // Cost per acquisition
    roas?: number;     // Return on ad spend
    cvr?: number;      // Conversion rate (%)
}

// ============================================
// CAMPAIGN INSIGHTS
// ============================================

/**
 * AI-generated campaign insights
 */
export interface CampaignInsights {
    best_creative: string | null;
    best_primary_text: string | null;
    best_headline: string | null;
    best_placement: string | null;
    best_combination: BestCombination | null;
    recommendations: string[];
    analyzed_at: string;
}

/**
 * Best performing combination
 */
export interface BestCombination {
    creative_id: string;
    primary_text_index: number;
    headline_index: number;
    placement: string;
    performance: {
        ctr: number;
        cpa: number;
        roas: number;
    };
}

// ============================================
// CAMPAIGN LIST (for loading)
// ============================================

/**
 * Campaign summary for list view
 */
export interface CampaignSummary {
    id: string;
    name: string;
    platform: AdPlatform;
    objective: string;
    status: 'active' | 'paused' | 'ended';
    date_range: {
        start: string;
        end: string;
    };
    performance: {
        spend: number;
        roas: number;
        conversions: number;
        ctr: number;
    };
    import_date: string;
    automation_level?: AutomationLevel;
}
