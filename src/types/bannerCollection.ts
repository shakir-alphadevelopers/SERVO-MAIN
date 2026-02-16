import { Timestamp } from "firebase/firestore";
import { BannerSizePreset } from "../config/bannerSizes";

export interface BannerSizeItem {
    id: string;                        // Unique ID for this size
    presetId: string;                  // Reference to BANNER_SIZE_PRESETS

    // Size info
    ratio: string;                     // "1:1", "9:16", etc.
    width: number;
    height: number;
    label: string;                     // "Square", "Story", etc.
    platform: string;                  // "Meta", "Instagram", etc.

    // Storage
    imageUrl: string;                  // Firebase Storage URL
    url?: string;                      // Legacy/Compatibility URL
    storagePath: string;               // Full path for deletion
    thumbnailUrl?: string;             // Optional smaller preview

    // Status
    status: 'pending' | 'generating' | 'done' | 'error';
    error?: string;

    // Timestamps  
    generatedAt?: Timestamp;
}

export interface BannerCollection {
    id: string;
    userId: string;
    workspaceId?: string;

    // Display info
    name: string;                      // Auto-generated: "Banner Collection - Jan 27, 2025"
    description?: string;              // Optional user description

    // Source banner info
    sourceType: 'original' | 'upgraded';
    sourceImageUrl?: string;           // Firebase Storage URL of source
    sourceThumbnailUrl?: string;       // Smaller preview for folder icon

    // Audit context (if available)
    auditScore?: number;
    auditId?: string;                  // Reference to original audit report

    // Generated sizes
    sizes: BannerSizeItem[];
    banners?: any[]; // Modern storage service structure
    items?: any[];   // Potential alias or legacy structure

    // Counts
    totalSizes: number;
    completedSizes: number;

    // Timestamps
    createdAt: Timestamp | string; // Allow string for serialization
    updatedAt: Timestamp | string;
}
