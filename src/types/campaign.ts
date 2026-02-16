export enum CampaignStatus {
    DRAFT = 'draft',
    ACTIVE = 'active',
    REVIEW = 'review',
    COMPLETED = 'completed',
    ARCHIVED = 'archived'
}

export interface Campaign {
    id: string;
    workspaceId: string;

    // Basic Info
    name: string;
    description?: string;
    status: CampaignStatus;

    // Metadata
    createdAt: Date | string; // Helper for simple serialization handling
    updatedAt: Date | string;
    createdBy: string; // userId

    // Organization
    tags: string[];
    color: string; // Hex color for visual identification

    // Denormalized counts (for performance)
    counts: {
        briefs: number;
        assets: number;
        deliverables: number;
        comments: number;
    };

    // Preview
    thumbnail?: string | null; // Storage URL; null if explicitly removed/none

    // Files (Phase 12)
    files?: {
        briefs: CampaignFile[];
        references: CampaignFile[];
        deliverables: CampaignFile[];
    };

    // Folders (Phase 15)
    folders?: CampaignFolder[];
}

export interface CampaignFolder {
    id: string;
    name: string;
    createdAt: Date;
    type: 'brief' | 'reference' | 'deliverable' | 'all'; // Are folders type-scoped? Typically yes in this UI structure.
    // Actually, user asked to group "Briefs, Images, Final Files" into *one* folder? 
    // "vajag izdpmat ka briefs, images un final failus, var iekšā, kad jau ir ielikti apvienot mapītē"
    // He implies grouping different types? 
    // But sections are separated by type. 
    // Usually folders are within a section.
    // "Briefs" section has folders. "References" section has folders.
    // Let's stick to section-scoped folders for now, or use 'type' to distinguish.
}

export interface CampaignFile {
    id: string;
    name: string;
    url: string;
    storagePath: string;
    type: 'brief' | 'reference' | 'deliverable';
    mimeType: string;
    size: number;
    uploadedAt: Date;
    uploadedBy: string;
    folderId?: string; // Phase 15
}

export interface UploadProgress {
    fileName: string;
    progress: number; // 0-100
    status: 'uploading' | 'success' | 'error';
    error?: string;
}

export interface FileValidationError {
    type: 'size' | 'type' | 'unknown';
    message: string;
}

export interface CreateCampaignInput {
    name: string;
    description?: string;
    tags?: string[];
    color?: string;
}

export interface UpdateCampaignInput {
    name?: string;
    description?: string;
    status?: CampaignStatus;
    tags?: string[];
    color?: string;
    thumbnail?: string | null;
}

export interface CampaignFilters {
    status?: CampaignStatus;
    search?: string;
    tags?: string[];
    sortBy?: 'name' | 'createdAt' | 'updatedAt';
    sortOrder?: 'asc' | 'desc';
}
