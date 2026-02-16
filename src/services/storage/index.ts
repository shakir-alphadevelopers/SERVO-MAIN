export * from './types';
export * from './errors';
export { StorageService } from './storageService';
// Explicitly export new Phase 3 types
export type { BrandColorPalette, BannerSet, CreativeDNA } from './types';

// Phase 4 types
export type {
    AIInsights,
    CampaignBrief,
    ExportManifest,
    VideoMetadata,
    // Phase 5
    SyncStatus,
    BackupMetadata,
    BrandVersion,
    ABTestConfig,
    ABTestResults
} from './types';
