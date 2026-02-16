import { ref, uploadBytes, getDownloadURL, getMetadata, uploadString, listAll, uploadBytesResumable } from "firebase/storage";
import { storage } from "@/services/core/firebase";
import { BrandBookMinimal, CreativeMetadataMinimal, BannerSet, SizeClassification, CreativeDNA, BannerSetWithBanners } from "./types";
import { StorageError, mapFirebaseError } from "./errors";

// Known standard banner sizes
const KNOWN_BANNER_SIZES = [
    // Display Ads (IAB) - Blue
    { width: 300, height: 250, name: 'Medium Rectangle', category: 'display' },
    { width: 728, height: 90, name: 'Leaderboard', category: 'display' },
    { width: 160, height: 600, name: 'Wide Skyscraper', category: 'display' },
    { width: 300, height: 600, name: 'Half Page', category: 'display' },
    { width: 970, height: 250, name: 'Billboard', category: 'display' },
    { width: 320, height: 50, name: 'Mobile Banner', category: 'display' },
    { width: 320, height: 100, name: 'Large Mobile Banner', category: 'display' },
    { width: 336, height: 280, name: 'Large Rectangle', category: 'display' },
    { width: 468, height: 60, name: 'Full Banner', category: 'display' },
    { width: 234, height: 60, name: 'Half Banner', category: 'display' },
    { width: 120, height: 600, name: 'Skyscraper', category: 'display' },
    { width: 970, height: 90, name: 'Super Banner', category: 'display' },

    // Social Media - Purple
    { width: 1080, height: 1080, name: 'Instagram Square', category: 'social' },
    { width: 1080, height: 1350, name: 'Instagram Portrait', category: 'social' },
    { width: 1080, height: 1920, name: 'Instagram Story', category: 'social' },
    { width: 1200, height: 628, name: 'Facebook Link Ad', category: 'social' },
    { width: 1200, height: 1200, name: 'Facebook Square', category: 'social' },
    { width: 1200, height: 627, name: 'LinkedIn Single Image', category: 'social' },
    { width: 1104, height: 736, name: 'LinkedIn Horizontal', category: 'social' },
    { width: 1200, height: 675, name: 'Twitter Card', category: 'social' },
    { width: 1000, height: 1500, name: 'Pinterest Standard Pin', category: 'social' },
    { width: 1000, height: 1000, name: 'Pinterest Square', category: 'social' },
    { width: 720, height: 1280, name: 'TikTok In-Feed', category: 'social' },

    // Google Ads - Green
    { width: 1200, height: 628, name: 'Google Display Landscape', category: 'google' },
    { width: 1200, height: 1200, name: 'Google Display Square', category: 'google' },

    // Video/Motion - Orange
    { width: 1920, height: 1080, name: 'HD Landscape', category: 'video' },
    { width: 1080, height: 1920, name: 'Vertical Video', category: 'video' },
    { width: 1080, height: 1080, name: 'Square Video', category: 'video' },
    { width: 1280, height: 720, name: 'HD 720p', category: 'video' },
] as const;

// Valid aspect ratios for Tier 2
const VALID_ASPECT_RATIOS = [
    { ratio: 1.0, name: '1:1 Square', category: 'social' },
    { ratio: 0.8, name: '4:5 Portrait', category: 'social' },
    { ratio: 0.5625, name: '9:16 Story', category: 'social' },
    { ratio: 1.91, name: '1.91:1 Link', category: 'social' },
    { ratio: 1.7778, name: '16:9 Landscape', category: 'video' },
    { ratio: 0.6667, name: '2:3 Pinterest', category: 'social' },
    { ratio: 1.3333, name: '4:3 Classic', category: 'display' },
];

// Category colors
export const CATEGORY_COLORS: Record<string, string> = {
    'display': '#3B82F6', // Blue
    'social': '#A855F7',  // Purple
    'google': '#10B981',  // Green
    'video': '#F97316',   // Orange
    'custom': '#6B7280'   // Gray
};

// Phase 4 Types
export type DocumentCategory = 'brand_guidelines' | 'tone_of_voice' | 'messaging_guide' | 'visual_examples' | 'other';

export interface GuidelineDocument {
    id: string;
    type: DocumentCategory;
    filename: string;
    original_name: string;
    url: string;
    file_size: number;
    mime_type: string;
    uploaded_at: string;
}

export interface GuidelinesManifest {
    documents: GuidelineDocument[];
}

export class StorageService {
    /**
     * Helper to ensure all paths are workspace-scoped.
     * Path format: workspaces/{workspaceId}
     */
    private static basePath(workspaceId: string): string {
        if (!workspaceId) {
            throw new StorageError(
                "Workspace ID is required for all storage operations",
                "INVALID_INPUT"
            );
        }
        return `workspaces/${workspaceId}`;
    }

    /**
     * Upload multiple banners as a unified set
     */
    static async uploadBannerSet(
        workspaceId: string,
        setData: {
            name: string;
            description?: string;
            tags?: string[];
        },
        items: File[] | Array<{ file: File; dna?: Partial<CreativeDNA> }>,
        onProgress?: (bannerId: string, progress: number) => void
    ): Promise<BannerSet> {
        try {
            const setId = `set_${Date.now()}`;
            const bannerIds: string[] = [];
            // ✅ Initialize banners array to collect full details
            const banners: any[] = []; // Temporary type to collect various metadata

            for (const item of items) {
                // Handle both File and object input
                const file = item instanceof File ? item : item.file;
                const dnaOverride = item instanceof File ? {} : item.dna || {};

                // Detect size
                const dimensions = await this.detectImageSize(file);

                // Classify size (3-tier validation)
                const sizeInfo = this.classifyBannerSize(dimensions);

                // Generate banner ID
                const bannerId = `banner_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

                // Upload image file
                const ext = this.getFileExtension(file.name);
                const imagePath = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/image.${ext}`;

                // Upload with progress tracking
                const storageRef = ref(storage, imagePath);
                const uploadTask = uploadBytesResumable(storageRef, file);

                await new Promise<void>((resolve, reject) => {
                    uploadTask.on('state_changed',
                        (snapshot) => {
                            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                            if (onProgress) onProgress(bannerId, progress);
                        },
                        (error) => reject(error),
                        () => resolve()
                    );
                });

                // ✅ FIX: Use authenticated download URL instead of constructed one
                const imageUrl = await getDownloadURL(ref(storage, imagePath));

                // Create banner metadata
                // Initialize visual_dna with strict types, merging override
                const defaultVisualDNA: CreativeDNA['visual_dna'] = {
                    dominant_colors: [],
                    composition: 'center_focused',
                    style: 'minimal',
                    text_ratio: 0,
                    faces_detected: 0
                };

                const mergedVisualDNA = {
                    ...defaultVisualDNA,
                    ...(dnaOverride.visual_dna || {})
                };

                const metadata: CreativeDNA = {
                    ...dnaOverride,
                    id: bannerId,
                    type: 'image', // Updated type
                    source: 'user_upload',
                    uploaded_at: new Date().toISOString(),
                    set_id: setId, // Link to set
                    dimensions: {
                        width: dimensions.width,
                        height: dimensions.height,
                        aspect_ratio: this.calculateAspectRatio(dimensions.width, dimensions.height),
                        format: ext
                    },
                    size_classification: sizeInfo,
                    visual_dna: mergedVisualDNA,
                    performance: {
                        impressions: 0,
                        clicks: 0,
                        conversions: 0,
                        ctr: 0,
                        conversion_rate: 0,
                        status: 'testing'
                    },
                    content_tags: {
                        tone: '',
                        keywords: []
                    },
                    // ✅ NEW: Store path and URL
                    storage_path: imagePath,
                    image_url: imageUrl
                };

                // Save metadata
                const metadataPath = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/metadata.json`;
                const metadataBlob = new Blob([JSON.stringify(metadata, null, 2)], {
                    type: 'application/json'
                });
                await uploadBytes(ref(storage, metadataPath), metadataBlob);

                bannerIds.push(bannerId);

                // ✅ Collect banner for set metadata
                banners.push({
                    id: bannerId,
                    file: file, // Keep file for name extraction if needed (or just store name/dims)
                    dimensions: dimensions,
                    sizeInfo: sizeInfo,
                    // Store the correct URL and path in the set cache as well
                    imageUrl: imageUrl,
                    storagePath: imagePath
                });
            }

            // Create set metadata
            const set: any = {
                id: setId,
                name: setData.name,
                description: setData.description || '',
                tags: setData.tags || [],
                banner_ids: bannerIds,
                banner_count: bannerIds.length,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                // ✅ NEW: Save full banner details for UI
                banners: banners.map(b => ({
                    id: b.id || '',
                    name: b.file?.name || 'Untitled',
                    width: b.dimensions?.width || 0,
                    height: b.dimensions?.height || 0,
                    aspect_ratio: b.sizeInfo?.ratio || 'custom',
                    // Use real URL
                    url: b.imageUrl,
                    imageUrl: b.imageUrl, // Explicitly add imageUrl for consistency
                    thumbnail_url: b.imageUrl,
                    size_classification: b.sizeInfo || {},
                    storage_path: b.storagePath
                }))
            };

            // Save set metadata - both in storage AND Firestore for LibraryView
            const setPath = `${this.basePath(workspaceId)}/creatives/sets/${setId}.json`;
            const setBlob = new Blob([JSON.stringify(set, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, setPath), setBlob);

            // ✅ NEW: Write to Firestore so LibraryView can see it
            // We import dependencies dynamically to avoid circular dependencies in some cases, 
            // but here we likely need dbService logic or direct firestore access.
            // Let's use direct firestore access similar to saveCSVUploadInfo pattern if possible, 
            // or better, invoke dbService if imports allow. 
            // storageService usually is low level. But let's check imports.
            // We are inside storageService.ts. 
            // We can use the cached db export from google firebase.

            try {
                const { doc, setDoc } = await import("firebase/firestore");
                const { db } = await import("@/services/core/firebase");
                const { getAuth } = await import("firebase/auth");

                const user = getAuth().currentUser;
                if (user) {
                    // Determine Library Item structure
                    // Path: libraries/{userId}/items/{setId}
                    const libraryRef = doc(db, `libraries/${user.uid}/items/${setId}`);

                    const libraryItemData = {
                        id: setId,
                        title: set.name || 'Untitled Set',
                        type: 'BANNER_COLLECTION',
                        createdAt: new Date().toISOString(),
                        status: 'completed',
                        itemCount: set.banner_count || 0,
                        // Use first banner URL as thumbnail
                        thumbnailUrl: banners.length > 0 ? banners[0].imageUrl : null,
                        collectionData: {
                            ...set,
                        },
                        // Flattened banners for view
                        sizes: set.banners ? set.banners : []
                    };

                    await setDoc(libraryRef, libraryItemData);
                }
            } catch (fsError) {
                console.error("Failed to save to Firestore library:", fsError);
                // Non-blocking but warning
            }

            return set;
        } catch (error: any) {
            throw mapFirebaseError(error);
        }
    }

    /**
     * Download all banners in set as ZIP file
     */
    static async downloadBannerSet(
        workspaceId: string,
        setId: string,
        setName: string,
        onProgress?: (percent: number) => void
    ): Promise<void> {
        try {
            // Get set with all banners
            const set = await this.getCreativeSet(workspaceId, setId);

            // Create ZIP using JSZip
            const JSZip = (await import('jszip')).default;
            const zip = new JSZip();

            let processed = 0;
            const total = set.banners.length;

            // Add each banner to ZIP
            for (const banner of set.banners) {
                try {
                    // Use stored URL if available, otherwise try to fetch from path
                    let imageUrl = banner.image_url || banner.url;

                    if (!imageUrl && banner.storage_path) {
                        imageUrl = await this.getFileUrl(banner.storage_path);
                    } else if (!imageUrl && banner.id) {
                        // Fallback reconstruction if path missing (legacy)
                        const ext = banner.dimensions?.format || 'jpg';
                        const imagePath = `${this.basePath(workspaceId)}/creatives/images/${banner.id}/image.${ext}`;
                        try {
                            imageUrl = await this.getFileUrl(imagePath);
                        } catch (e) {
                            console.warn(`Could not find image for banner ${banner.id}`);
                        }
                    }

                    if (imageUrl) {
                        // Fetch image blob
                        let response;
                        try {
                            response = await fetch(imageUrl);
                            if (!response.ok) throw new Error('Fetch failed');
                        } catch (fetchErr) {
                            // If fetch fails (expired token?), try to refresh URL from path
                            if (banner.storage_path) {
                                console.log(`Refreshing URL for banner ${banner.id}...`);
                                imageUrl = await this.getFileUrl(banner.storage_path);
                                response = await fetch(imageUrl);
                            } else {
                                throw fetchErr;
                            }
                        }

                        const blob = await response.blob();

                        // Create descriptive filename
                        // 300x250_medium_rectangle.jpg
                        const width = banner.dimensions?.width || 0;
                        const height = banner.dimensions?.height || 0;
                        const sizeName = banner.size_classification?.name || 'banner';
                        const ext = banner.dimensions?.format || 'jpg';

                        const filename = `${banner.id}_${width}x${height}.${ext}`;

                        zip.file(filename, blob);
                    }
                } catch (e) {
                    console.warn(`Failed to add banner ${banner.id} to zip`, e);
                }

                processed++;
                if (onProgress) onProgress(Math.round((processed / total) * 90)); // Reserve last 10% for zip generation
            }

            if (onProgress) onProgress(90);

            // Generate ZIP file
            const zipBlob = await zip.generateAsync({
                type: 'blob',
                compression: 'DEFLATE',
                compressionOptions: { level: 6 }
            });

            if (onProgress) onProgress(100);

            // Trigger download
            const link = document.createElement('a');
            link.href = URL.createObjectURL(zipBlob);
            link.download = `${setName.replace(/[^a-z0-9]/gi, '_')}_banners.zip`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);

        } catch (error: any) {
            console.error('Failed to download banner set:', error);
            throw new Error('Failed to download banner set');
        }
    }

    /**
     * MIGRATION: Fix broken image URLs in existing sets
     */
    static async fixBrokenBannerUrls(workspaceId: string): Promise<void> {
        try {
            console.log("Starting broken URL migration...");
            const sets = await this.listCreativeSets(workspaceId);

            for (const set of sets) {
                let setUpdated = false;
                const updatedBanners = [];

                if (!set.banner_ids) continue;

                // 1. Update individual banner metadata
                for (const bannerId of set.banner_ids) {
                    try {
                        const banner = await this.getCreativeDNA(workspaceId, bannerId);

                        // Check if URL is broken (e.g. contains specific pattern or just ensure we refresh it)
                        // For safety, we just always refresh using getDownloadURL if we can derive path
                        if (banner) {
                            const ext = banner.dimensions?.format || 'jpg';
                            const imagePath = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/image.${ext}`;

                            // Get fresh URL
                            const freshUrl = await getDownloadURL(ref(storage, imagePath));

                            // Update if different
                            if (banner.image_url !== freshUrl || !banner.storage_path) {
                                banner.image_url = freshUrl;
                                banner.storage_path = imagePath;
                                banner.url = freshUrl; // Legacy field support

                                // Save updated metadata
                                await this.saveCreativeMetadata(workspaceId, bannerId, banner);
                                console.log(`Fixed banner ${bannerId}`);
                            }
                            updatedBanners.push(banner);
                        }
                    } catch (e) {
                        console.warn(`Skipping banner ${bannerId} in migration:`, e);
                    }
                }

                // 2. Update set metadata with fresh URLs
                // We re-construct the banners array for the set
                const newBannersList = updatedBanners.map(b => ({
                    id: b.id,
                    name: `Banner ${b.dimensions.width}x${b.dimensions.height}`,
                    width: b.dimensions.width,
                    height: b.dimensions.height,
                    aspect_ratio: b.dimensions.aspect_ratio,
                    url: b.image_url,
                    thumbnail_url: b.image_url,
                    size_classification: b.size_classification,
                    storage_path: b.storage_path
                }));

                // Update set file
                const setPath = `${this.basePath(workspaceId)}/creatives/sets/${set.id}.json`;
                const updatedSet = { ...set, banners: newBannersList, updated_at: new Date().toISOString() };

                const setBlob = new Blob([JSON.stringify(updatedSet, null, 2)], { type: 'application/json' });
                await uploadBytes(ref(storage, setPath), setBlob);

                // Update Firestore Library Item if possible
                try {
                    const { doc, updateDoc } = await import("firebase/firestore");
                    const { db } = await import("@/services/core/firebase");
                    const { getAuth } = await import("firebase/auth");
                    const user = getAuth().currentUser;

                    if (user) {
                        const libraryRef = doc(db, `libraries/${user.uid}/items/${set.id}`);
                        // Just update the sizes/banners field
                        await updateDoc(libraryRef, {
                            sizes: newBannersList,
                            "collectionData.banners": newBannersList,
                            thumbnailUrl: newBannersList.length > 0 ? newBannersList[0].url : null
                        });
                    }
                } catch (e) {
                    console.warn("Could not update firestore library for set " + set.id);
                }
            }
            console.log("Migration complete.");
        } catch (e) {
            console.error("Migration failed:", e);
        }
    }

    /**
     * Get banner set with all banners
     */
    static async getCreativeSet(
        workspaceId: string,
        setId: string
    ): Promise<BannerSetWithBanners> {
        try {
            // Get set metadata
            const setPath = `${this.basePath(workspaceId)}/creatives/sets/${setId}.json`;
            const setUrl = await this.getFileUrl(setPath);
            const setResponse = await fetch(setUrl);
            const set: BannerSet = await setResponse.json();

            // Get all banners in set
            const banners: CreativeDNA[] = [];

            // Optimization: If set.banners exists (cached), use it as base.
            // But we prefer fresh DNA if possible.
            const cachedBannersMap = new Map<string, any>(
                ((set as any).banners || []).map((b: any) => [b.id, b])
            );

            for (const bannerId of (set.banner_ids || [])) {
                try {
                    const banner = await this.getCreativeDNA(workspaceId, bannerId);
                    if (banner) {
                        banners.push(banner);
                    } else if (cachedBannersMap.has(bannerId)) {
                        // Fallback to cached
                        const cached = cachedBannersMap.get(bannerId);
                        // Convert cached minimal banner to CreativeDNA structure if needed (partial)
                        banners.push({
                            id: bannerId,
                            url: cached.url || cached.imageUrl,
                            image_url: cached.imageUrl || cached.url,
                            storage_path: cached.storage_path,
                            dimensions: {
                                width: cached.width || 0,
                                height: cached.height || 0,
                                aspect_ratio: cached.aspect_ratio || '1:1',
                                format: 'jpg' // guess
                            },
                            size_classification: cached.size_classification,
                            // defaults
                            type: 'image',
                            source: 'user_upload',
                            uploaded_at: set.created_at,
                            set_id: set.id,
                            visual_dna: {} as any,
                            performance: {} as any,
                            content_tags: {} as any
                        });
                    }
                } catch (err) {
                    console.warn(`Failed to load banner ${bannerId} DNA:`, err);
                    if (cachedBannersMap.has(bannerId)) {
                        // Fallback to cached on error
                        const cached = cachedBannersMap.get(bannerId);
                        banners.push({
                            id: bannerId,
                            url: cached.url || cached.imageUrl,
                            image_url: cached.imageUrl || cached.url,
                            storage_path: cached.storage_path,
                            dimensions: {
                                width: cached.width || 0,
                                height: cached.height || 0,
                                aspect_ratio: cached.aspect_ratio || '1:1',
                                format: 'jpg'
                            },
                            size_classification: cached.size_classification,
                            type: 'image',
                            source: 'user_upload',
                            uploaded_at: set.created_at,
                            set_id: set.id,
                            visual_dna: {} as any,
                            performance: {} as any,
                            content_tags: {} as any
                        });
                    }
                }
            }
            return {
                ...set,
                banners
            };
        } catch (error: any) {
            throw mapFirebaseError(error);
        }
    }

    /**
     * List all banner sets
     */
    static async listCreativeSets(
        workspaceId: string
    ): Promise<BannerSet[]> {
        try {
            const setsPath = `${this.basePath(workspaceId)}/creatives/sets/`;
            const listRef = ref(storage, setsPath);
            const fileList = await listAll(listRef);

            const sets: BannerSet[] = [];
            for (const item of fileList.items) {
                try {
                    const url = await getDownloadURL(item);
                    const response = await fetch(url);
                    const set = await response.json();
                    sets.push(set);
                } catch (err) {
                    console.warn(`Failed to load set from ${item.name}:`, err);
                }
            }

            // Sort by created date (newest first)
            return sets.sort((a, b) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
        } catch (error: any) {
            console.warn('No sets found', error);
            return [];
        }
    }


    /**
     * Detect image dimensions from file
     */
    static detectImageSize(file: File): Promise<{ width: number; height: number }> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                resolve({ width: img.width, height: img.height });
                URL.revokeObjectURL(img.src);
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = URL.createObjectURL(file);
        });
    }

    /**
     * Classify banner size using 3-tier validation
     */
    static classifyBannerSize(dimensions: { width: number; height: number }): SizeClassification {
        // TIER 1: Known standard sizes
        const knownSize = KNOWN_BANNER_SIZES.find(
            s => s.width === dimensions.width && s.height === dimensions.height
        );

        if (knownSize) {
            return {
                tier: 1,
                category: knownSize.category,
                name: knownSize.name,
                badge_color: CATEGORY_COLORS[knownSize.category]
            };
        }

        // TIER 2: Valid aspect ratio
        const aspectRatio = dimensions.width / dimensions.height;
        const matchedRatio = VALID_ASPECT_RATIOS.find(
            r => Math.abs(r.ratio - aspectRatio) < 0.01 // Tolerance for floating point
        );

        if (matchedRatio) {
            const category = matchedRatio.category;
            // Ensure category key exists in CATEGORY_COLORS, default to gray if not
            const baseColor = CATEGORY_COLORS[category] || '#6B7280';

            return {
                tier: 2,
                category: category as any,
                name: matchedRatio.name,
                badge_color: baseColor + '99', // 60% opacity
                note: 'Valid aspect ratio'
            };
        }

        // TIER 3: Custom size
        return {
            tier: 3,
            category: 'custom',
            name: 'Custom',
            badge_color: '#6B7280',
            warning: 'Non-standard size - may not be supported on all platforms'
        };
    }

    /**
     * Calculate aspect ratio string
     */
    private static calculateAspectRatio(width: number, height: number): string {
        const gcd = (a: number, b: number): number => b === 0 ? a : gcd(b, a % b);
        const divisor = gcd(width, height);
        return `${width / divisor}:${height / divisor}`;
    }

    /**
     * Get file extension
     */
    private static getFileExtension(filename: string): string {
        return filename.split('.').pop()?.toLowerCase() || 'jpg';
    }


    /**
     * Upload specific brand assets (logos, fonts, etc)
     */
    static async uploadLogo(
        workspaceId: string,
        file: File,
        type: 'primary' | 'secondary' | 'favicon' = 'primary'
    ): Promise<string> {
        try {
            const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");
            if (!file) throw new StorageError("No file provided", "INVALID_INPUT");

            const ext = type === 'favicon' ? 'ico' : (file.name.split('.').pop() || 'png');
            // Structured path: brand/current/logos/{type}.{ext}
            const path = `${this.basePath(workspaceId)}/brand/current/logos/${type}.${ext}`;

            const storageRef = ref(storage, path);

            const metadata = {
                contentType: file.type,
                customMetadata: {
                    originalName: file.name,
                    uploadedAt: new Date().toISOString(),
                    workspaceId,
                    type
                }
            };

            await uploadBytes(storageRef, file, metadata);
            return await getDownloadURL(storageRef);

        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError(
                "Failed to upload logo",
                "UPLOAD_FAILED",
                { originalError: error.message }
            );
        }
    }

    /**
     * Get file download URL from storage path
     */
    static async getFileUrl(path: string): Promise<string> {
        try {
            const { ref, getDownloadURL } = await import("firebase/storage");
            const storageRef = ref(storage, path);
            return await getDownloadURL(storageRef);
        } catch (error: any) {
            // If object not found, usually means no logo uploaded yet
            if (error.code === 'storage/object-not-found') {
                throw new StorageError("File not found", "NOT_FOUND");
            }
            throw new StorageError(
                "Failed to get file URL",
                "DOWNLOAD_FAILED",
                { error: error.message }
            );
        }
    }

    /**
     * Delete file from storage
     */
    static async deleteFile(path: string): Promise<void> {
        try {
            const { ref, deleteObject } = await import("firebase/storage");
            const storageRef = ref(storage, path);
            await deleteObject(storageRef);
        } catch (error: any) {
            if (error.code === 'storage/object-not-found') return; // Already deleted
            throw new StorageError(
                "Failed to delete file",
                "DELETE_FAILED",
                { error: error.message }
            );
        }
    }

    /**
     * Get file metadata (size, type, etc)
     */
    static async getFileMetadata(path: string): Promise<import("firebase/storage").FullMetadata> {
        try {
            const { ref, getMetadata } = await import("firebase/storage");
            const storageRef = ref(storage, path);
            return await getMetadata(storageRef);
        } catch (error: any) {
            throw new StorageError(
                "Failed to get file metadata",
                "METADATA_FAILED",
                { error: error.message }
            );
        }
    }

    /**
     * Upload a banner creative
     * Path: creatives/images/{bannerId}/original.jpg
     */
    static async uploadBanner(
        workspaceId: string,
        bannerId: string,
        file: File
    ): Promise<string> {
        try {
            if (!bannerId) throw new StorageError("Banner ID is required", "INVALID_INPUT");

            const ext = file.name.split('.').pop() || 'jpg';
            const path = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/assets/original.${ext}`;

            const storageRef = ref(storage, path);

            const metadata = {
                contentType: file.type,
                customMetadata: {
                    bannerId,
                    workspaceId,
                    uploadedAt: new Date().toISOString()
                }
            };

            await uploadBytes(storageRef, file, metadata);
            return await getDownloadURL(storageRef);

        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError(
                "Failed to upload banner",
                "UPLOAD_FAILED",
                { bannerId, error: error.message }
            );
        }
    }

    /**
     * Save creative metadata (DNA) as JSON sidecar
     */
    static async saveCreativeMetadata(
        workspaceId: string,
        bannerId: string,
        metadata: CreativeMetadataMinimal
    ): Promise<void> {
        try {
            const path = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/metadata.json`;
            const storageRef = ref(storage, path);

            const blob = new Blob([JSON.stringify(metadata, null, 2)], {
                type: 'application/json'
            });

            await uploadBytes(storageRef, blob, {
                contentType: 'application/json',
                customMetadata: { workspaceId, bannerId }
            });

        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError(
                "Failed to save metadata",
                "UPLOAD_FAILED",
                { bannerId, error: error.message }
            );
        }
    }

    /**
     * Upload a CSV file
     * Path: workspaces/{workspaceId}/uploads/{userId}/csv/{uploadId}/original.csv
     */
    static async uploadCSV(
        workspaceId: string,
        userId: string,
        uploadId: string,
        file: File | string
    ): Promise<string> {
        try {
            if (!userId) throw new StorageError("User ID is required", "INVALID_INPUT");
            if (!uploadId) throw new StorageError("Upload ID is required", "INVALID_INPUT");

            const path = `${this.basePath(workspaceId)}/uploads/${userId}/csv/${uploadId}/original.csv`;
            const storageRef = ref(storage, path);

            const metadata = {
                contentType: 'text/csv',
                customMetadata: {
                    uploadId,
                    userId,
                    workspaceId,
                    uploadedAt: new Date().toISOString()
                }
            };

            if (typeof file === 'string') {
                await uploadString(storageRef, file, 'raw', metadata);
            } else {
                await uploadBytes(storageRef, file, metadata);
            }

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError(
                "Failed to upload CSV",
                "UPLOAD_FAILED",
                { uploadId, error: error.message }
            );
        }
    }

    /**
     * Save CSV upload metadata to Firestore (Reports collection)
     */
    static async saveCSVUploadInfo(
        userId: string,
        file: File,
        storagePath: string,
        downloadURL: string,
        metadata: {
            rowCount: number;
            columns: string[];
            dimensionType: 'DEMOGRAPHIC' | 'PLACEMENT' | 'CREATIVE' | 'DAILY';
        }
    ): Promise<string> {
        try {
            const { addDoc, collection, serverTimestamp } = await import("firebase/firestore");
            const { db } = await import("@/services/core/firebase");

            const reportRef = await addDoc(collection(db, 'reports'), {
                userId,
                fileName: file.name,
                storagePath,
                downloadURL,
                rowCount: metadata.rowCount,
                columns: metadata.columns,
                uploadDate: serverTimestamp(),
                fileSize: file.size,
                type: 'csv_upload',
                dimensionType: metadata.dimensionType,
                status: 'uploaded'
            });

            return reportRef.id;
        } catch (error: any) {
            throw new StorageError(
                "Failed to save CSV info",
                "UPLOAD_FAILED",
                { error: error.message }
            );
        }
    }

    // --- PHASE 3: FEATURE EXPANSION ---

    // --- PHASE 4: ADVANCED FEATURES ---

    /**
     * Upload campaign brief document
     * Validates file type (PDF, DOC, DOCX)
     */
    static async uploadCampaignBrief(
        workspaceId: string,
        campaignId: string,
        file: File,
        type: 'creative_brief' | 'requirements' | 'reference' = 'creative_brief'
    ): Promise<string> {
        try {
            // Validation: Check file type
            const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
            if (!validTypes.includes(file.type)) {
                // Allow reference images too if type is reference
                if (type === 'reference' && file.type.startsWith('image/')) {
                    // Valid
                } else {
                    // We'll warn but allow for flexible inputs, mostly enforcing for strict brief docs if needed
                    // For now, let's strictly enforce PDF/Doc for 'creative_brief'
                    if (type === 'creative_brief' && !validTypes.includes(file.type)) {
                        throw new StorageError("Creative brief must be PDF or Word document", "INVALID_INPUT");
                    }
                }
            }

            const ext = file.name.split('.').pop();
            const filename = type === 'reference'
                ? `${type}_${Date.now()}.${ext}`
                : `${type}.${ext}`;

            const path = `${this.basePath(workspaceId)}/campaigns/${campaignId}/brief/${filename}`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: file.type,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    campaignId,
                    briefType: type,
                    originalName: file.name
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to upload brief", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Upload campaign asset (hero image, background, etc.)
     */
    static async uploadCampaignAsset(
        workspaceId: string,
        campaignId: string,
        file: File,
        assetType: string
    ): Promise<string> {
        try {
            const path = `${this.basePath(workspaceId)}/campaigns/${campaignId}/assets/${assetType}_${file.name}`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: file.type,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    campaignId,
                    assetType
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            throw new StorageError("Failed to upload asset", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Upload campaign deliverable (final package)
     */
    static async uploadCampaignDeliverable(
        workspaceId: string,
        campaignId: string,
        file: File
    ): Promise<string> {
        try {
            const path = `${this.basePath(workspaceId)}/campaigns/${campaignId}/deliverables/${file.name}`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: file.type,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    campaignId
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            throw new StorageError("Failed to upload deliverable", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Create data export package
     */
    static async createExport(
        workspaceId: string,
        exportId: string,
        data: Blob,
        metadata: {
            type: 'banners' | 'analytics' | 'campaigns' | 'full';
            description?: string;
            itemCount?: number;
        }
    ): Promise<string> {
        try {
            // Upload data file
            const dataPath = `${this.basePath(workspaceId)}/exports/${exportId}/data.zip`;
            const storageRef = ref(storage, dataPath);

            await uploadBytes(storageRef, data, {
                contentType: 'application/zip',
                customMetadata: {
                    exportId,
                    exportType: metadata.type,
                    createdAt: new Date().toISOString(),
                    itemCount: String(metadata.itemCount || 0)
                }
            });

            const url = await getDownloadURL(storageRef);

            // Save export manifest
            const manifest: import('./types').ExportManifest = {
                exportId,
                ...metadata,
                created_at: new Date().toISOString(),
                download_url: url,
                file_size: data.size
            };

            const manifestPath = `${this.basePath(workspaceId)}/exports/${exportId}/manifest.json`;
            const manifestBlob = new Blob([JSON.stringify(manifest, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, manifestPath), manifestBlob);

            return url;
        } catch (error: any) {
            throw new StorageError("Failed to create export", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * List all exports for workspace
     */
    static async listExports(
        workspaceId: string
    ): Promise<Array<{ exportId: string; manifest: import('./types').ExportManifest }>> {
        try {
            const { listAll } = await import("firebase/storage");
            const exportsPath = `${this.basePath(workspaceId)}/exports`;
            const listRef = ref(storage, exportsPath);
            const res = await listAll(listRef);

            // Exports are folders, so we list prefixes
            // But Firebase Storage 'listAll' on a folder returns prefixes (subfolders)
            // We need to go into each subfolder to find manifest.json
            // OPTIMIZATION: Instead of full traversal, simply list the folders and construct expected manifest path
            const exports = await Promise.all(
                res.prefixes.map(async (folderRef) => {
                    // folderRef.name is the exportId
                    const exportId = folderRef.name;
                    const manifestPath = `${exportsPath}/${exportId}/manifest.json`;
                    try {
                        const url = await getDownloadURL(ref(storage, manifestPath));
                        const response = await fetch(url);
                        const manifest = await response.json();
                        return { exportId, manifest };
                    } catch (e) {
                        return null; // Skip incomplete exports
                    }
                })
            );

            return exports.filter(e => e !== null) as any;
        } catch (error: any) {
            // If folder doesn't exist yet, return empty
            if (error.code === 'storage/object-not-found') return [];
            throw new StorageError("Failed to list exports", "NOT_FOUND", { error: error.message });
        }
    }

    /**
     * Upload video creative (source)
     */
    static async uploadVideo(
        workspaceId: string,
        creativeId: string,
        file: File,
        type: 'source' | 'transcoded' = 'source'
    ): Promise<string> {
        try {
            // Placeholder: In Phase 5 we will add transcoding triggers here
            const ext = file.name.split('.').pop();
            const filename = type === 'source'
                ? `original.${ext}`
                : `transcoded.${ext}`;

            const path = `${this.basePath(workspaceId)}/creatives/videos/${creativeId}/${type}/${filename}`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: file.type,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    creativeId,
                    videoType: type,
                    originalName: file.name
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            throw new StorageError("Failed to upload video", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Upload video thumbnail
     */
    static async uploadVideoThumbnail(
        workspaceId: string,
        creativeId: string,
        file: File,
        frameNumber: number
    ): Promise<string> {
        try {
            const frameStr = String(frameNumber).padStart(3, '0');
            const path = `${this.basePath(workspaceId)}/creatives/videos/${creativeId}/thumbnails/frame_${frameStr}.jpg`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: 'image/jpeg',
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    creativeId,
                    frameNumber: String(frameNumber)
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            throw new StorageError("Failed to upload thumbnail", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Save video metadata (DNA)
     */
    static async saveVideoMetadata(
        workspaceId: string,
        creativeId: string,
        metadata: import('./types').VideoMetadata
    ): Promise<void> {
        try {
            const path = `${this.basePath(workspaceId)}/creatives/videos/${creativeId}/metadata.json`;
            const blob = new Blob([JSON.stringify(metadata, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, path), blob);
        } catch (error: any) {
            throw new StorageError("Failed to save video metadata", "UPLOAD_FAILED", { error: error.message });
        }
    }

    // --- PHASE 3: FEATURE EXPANSION (Continued) ---

    /**
     * Upload brand color palette
     */
    static async uploadColorPalette(
        workspaceId: string,
        palette: {
            primary: string;
            secondary: string;
            accent?: string;
            [key: string]: string | undefined;
        }
    ): Promise<string> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/colors/palette.json`;
            const blob = new Blob([JSON.stringify(palette, null, 2)], {
                type: 'application/json'
            });
            const storageRef = ref(storage, path);

            const metadata = {
                contentType: 'application/json',
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    colorCount: String(Object.keys(palette).length)
                }
            };

            await uploadBytes(storageRef, blob, metadata);
            return await getDownloadURL(storageRef);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to upload palette", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Get brand color palette
     */
    static async getColorPalette(
        workspaceId: string
    ): Promise<Record<string, string> | null> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/colors/palette.json`;
            const storageRef = ref(storage, path);
            const url = await getDownloadURL(storageRef);
            const response = await fetch(url);
            return await response.json();
        } catch (error) {
            console.warn('Color palette not found');
            return null;
        }
    }

    /**
     * Upload brand font configuration
     */
    static async uploadBrandFonts(
        workspaceId: string,
        config: { heading: string; body: string }
    ): Promise<string> {
        try {
            const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");
            const path = `${this.basePath(workspaceId)}/brand/current/fonts/config.json`;

            const fontsData = {
                ...config,
                updated_at: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(fontsData, null, 2)], {
                type: 'application/json'
            });

            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, blob, {
                contentType: 'application/json',
                customMetadata: {
                    uploadedAt: new Date().toISOString()
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to upload fonts", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Get brand font configuration
     */
    static async getBrandFonts(
        workspaceId: string
    ): Promise<{ heading: string; body: string } | null> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/fonts/config.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            return await response.json();
        } catch (error) {
            console.warn('Fonts not found, using defaults');
            return null;
        }
    }

    /**
     * Upload custom brand font file
     */
    static async uploadFont(
        workspaceId: string,
        file: File,
        type: 'primary' | 'secondary'
    ): Promise<string> {
        try {
            const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");

            // Get file extension
            const ext = file.name.split('.').pop()?.toLowerCase();
            const validExts = ['woff2', 'ttf', 'otf'];

            if (!ext || !validExts.includes(ext)) {
                throw new StorageError(
                    'Invalid font format. Use .woff2, .ttf, or .otf',
                    'UPLOAD_FAILED', // Use standard error code
                    { originalError: "Invalid file extension" }
                );
            }

            // mime types map
            const mimeTypes: Record<string, string> = {
                'woff2': 'font/woff2',
                'ttf': 'font/ttf',
                'otf': 'font/otf'
            };
            const contentType = mimeTypes[ext] || 'application/octet-stream';

            const path = `${this.basePath(workspaceId)}/brand/current/fonts/${type}.${ext}`;
            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    fontType: type,
                    originalName: file.name,
                    fileSize: String(file.size)
                }
            });

            return await getDownloadURL(storageRef);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to upload font", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Save custom font configuration metadata
     */
    static async saveCustomFontConfig(
        workspaceId: string,
        config: any
    ): Promise<void> {
        try {
            const { ref, uploadBytes } = await import("firebase/storage");
            const path = `${this.basePath(workspaceId)}/brand/current/fonts/custom_config.json`;
            const blob = new Blob([JSON.stringify(config, null, 2)], {
                type: 'application/json'
            });
            const storageRef = ref(storage, path);
            await uploadBytes(storageRef, blob);
        } catch (error: any) {
            throw new StorageError("Failed to save font config", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Get custom font configuration
     */
    static async getCustomFontConfig(
        workspaceId: string
    ): Promise<any | null> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/fonts/custom_config.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            return await response.json();
        } catch {
            return null;
        }
    }

    /**
     * Upload a set of banners (multiple sizes)
     */




    /**
     * Save full Creative DNA (extended metadata)
     */
    static async saveCreativeDNA(
        workspaceId: string,
        creativeId: string,
        dna: import('./types').CreativeDNA // Use import type to avoid circular dep issues in some envs
    ): Promise<void> {
        try {
            const path = `${this.basePath(workspaceId)}/creatives/images/${creativeId}/metadata.json`;
            const blob = new Blob([JSON.stringify(dna, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, path), blob);
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to save Creative DNA", "UPLOAD_FAILED", { error: error.message });
        }
    }


    /**
     * Analyze winning creatives to extract patterns
     * Generates insights/latest.json
     */
    static async analyzeWinningPatterns(
        workspaceId: string
    ): Promise<import('./types').AIInsights> {
        try {
            console.time('analyzeWinningPatterns');
            const { listAll } = await import("firebase/storage");
            const winningPath = `${this.basePath(workspaceId)}/ai/training_data/winning_creatives`;
            const listRef = ref(storage, winningPath);
            const res = await listAll(listRef);

            if (res.items.length === 0) {
                return {
                    total_winning_creatives: 0,
                    avg_ctr: 0,
                    top_colors: [],
                    top_compositions: [],
                    top_styles: [],
                    top_keywords: [],
                    best_tone: [],
                    generated_at: new Date().toISOString()
                };
            }

            // Performance warning for large datasets
            if (res.items.length > 200) {
                console.warn(`⚠️ Analyzing ${res.items.length} winning creatives. This may take a while.`);
            }

            // Fetch all DNA files (Parallel fetch)
            const dnas: import('./types').CreativeDNA[] = await Promise.all(
                res.items.map(async (itemRef) => {
                    const url = await getDownloadURL(itemRef);
                    const response = await fetch(url);
                    return await response.json();
                })
            );

            // Analysis Accumulators
            const colorFreq: Record<string, number> = {};
            const styleFreq: Record<string, number> = {};
            const compFreq: Record<string, number> = {};
            const keywordFreq: Record<string, number> = {};
            const toneFreq: Record<string, number> = {};
            let totalCtr = 0;

            dnas.forEach(dna => {
                // Colors
                dna.visual_dna?.dominant_colors?.forEach(c => {
                    colorFreq[c] = (colorFreq[c] || 0) + 1;
                });
                // Styles
                const style = dna.visual_dna?.style;
                if (style) styleFreq[style] = (styleFreq[style] || 0) + 1;
                // Composition
                const comp = dna.visual_dna?.composition;
                if (comp) compFreq[comp] = (compFreq[comp] || 0) + 1;

                // Keywords (Phase 5)
                dna.content_tags?.keywords?.forEach(k => {
                    keywordFreq[k] = (keywordFreq[k] || 0) + 1;
                });
                // Tone (Phase 5)
                const tone = dna.content_tags?.tone;
                if (tone) toneFreq[tone] = (toneFreq[tone] || 0) + 1;

                // CTR
                totalCtr += dna.performance?.ctr || 0;
            });

            const insights: import('./types').AIInsights = {
                total_winning_creatives: dnas.length,
                avg_ctr: dnas.length > 0 ? totalCtr / dnas.length : 0,
                top_colors: Object.entries(colorFreq).sort(([, a], [, b]) => b - a).slice(0, 5).map(([c, f]) => ({ color: c, frequency: f })),
                top_styles: Object.entries(styleFreq).sort(([, a], [, b]) => b - a).slice(0, 5).map(([s, f]) => ({ style: s, frequency: f })),
                top_compositions: Object.entries(compFreq).sort(([, a], [, b]) => b - a).slice(0, 5).map(([c, f]) => ({ composition: c, frequency: f })),
                top_keywords: Object.entries(keywordFreq).sort(([, a], [, b]) => b - a).slice(0, 5).map(([k, f]) => ({ keyword: k, frequency: f })),
                best_tone: Object.entries(toneFreq).sort(([, a], [, b]) => b - a).slice(0, 5).map(([t, f]) => ({ tone: t, frequency: f })),
                generated_at: new Date().toISOString()
            };

            // Save insights to storage to match directory structure
            const insightsPath = `${this.basePath(workspaceId)}/ai/training_data/insights/latest.json`;
            const blob = new Blob([JSON.stringify(insights, null, 2)], { type: 'application/json' });
            await uploadBytes(ref(storage, insightsPath), blob);

            return insights;

        } catch (error: any) {
            throw new StorageError("Failed to analyze patterns", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Get latest AI insights
     */
    static async getAIInsights(
        workspaceId: string
    ): Promise<import('./types').AIInsights | null> {
        try {
            const path = `${this.basePath(workspaceId)}/ai/training_data/insights/latest.json`;
            const storageRef = ref(storage, path);
            const url = await getDownloadURL(storageRef);
            const response = await fetch(url);
            return await response.json();
        } catch (error) {
            return null; // Return null if no insights exist yet
        }
    }

    /**
     * Helper: Parse dimensions from size string
     */
    private static parseDimensions(size: string): { width: number; height: number } {
        const [width, height] = size.split('x').map(Number);
        return { width, height };
    }



    /**
     * Retrieve creative metadata
     */
    static async getCreativeMetadata(
        workspaceId: string,
        bannerId: string
    ): Promise<CreativeMetadataMinimal> {
        try {
            const path = `${this.basePath(workspaceId)}/creatives/images/${bannerId}/metadata.json`;
            const storageRef = ref(storage, path);

            const url = await getDownloadURL(storageRef);
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`Fetch failed with status ${response.status}`);
            }

            return await response.json();

        } catch (error: any) {
            if (error.code === 'storage/object-not-found') {
                throw new StorageError("Metadata not found", "NOT_FOUND", { bannerId });
            }
            throw new StorageError(
                "Failed to retrieve metadata",
                "UPLOAD_FAILED", // Or DOWNLOAD_FAILED if we had that code
                { bannerId, error: error.message }
            );
        }
    }

    // --- PHASE 4: BRAND GUIDELINES ---

    /**
     * Upload brand guideline document
     */
    static async uploadBrandGuideline(
        workspaceId: string,
        file: File,
        category?: DocumentCategory
    ): Promise<string> {
        try {
            const { ref, uploadBytes, getDownloadURL } = await import("firebase/storage");

            // Simple validation
            const MAX_SIZE = 10 * 1024 * 1024; // 10MB
            if (file.size > MAX_SIZE) {
                throw new StorageError('File too large (max 10MB)', 'UPLOAD_FAILED', { originalError: 'File too large' });
            }

            const allowedTypes = ['application/pdf', 'text/markdown', 'image/jpeg', 'image/jpg', 'image/png'];
            const ext = file.name.split('.').pop()?.toLowerCase();
            const allowedExts = ['pdf', 'md', 'jpg', 'jpeg', 'png'];

            if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext || '')) {
                throw new StorageError('Invalid file type', 'UPLOAD_FAILED', { originalError: 'Invalid file type' });
            }

            const timestamp = Date.now();
            let path: string;

            if (category === 'visual_examples') {
                path = `${this.basePath(workspaceId)}/brand/current/guidelines/visual_examples/${timestamp}_${file.name}`;
            } else {
                path = `${this.basePath(workspaceId)}/brand/current/guidelines/${timestamp}_${file.name}`;
            }

            const storageRef = ref(storage, path);

            await uploadBytes(storageRef, file, {
                contentType: file.type,
                customMetadata: {
                    uploadedAt: new Date().toISOString(),
                    category: category || 'other',
                    originalName: file.name,
                    fileSize: String(file.size)
                }
            });

            const url = await getDownloadURL(storageRef);

            const doc: GuidelineDocument = {
                id: `doc_${timestamp}`,
                type: category || 'other',
                filename: path.split('/').pop()!,
                original_name: file.name,
                url,
                file_size: file.size,
                mime_type: file.type,
                uploaded_at: new Date().toISOString()
            };

            await this.updateGuidelinesManifest(workspaceId, doc);

            return url;

        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to upload guideline", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Update guidelines manifest with new document
     */
    static async updateGuidelinesManifest(
        workspaceId: string,
        document: GuidelineDocument
    ): Promise<void> {
        try {
            const { ref, uploadBytes } = await import("firebase/storage");
            const manifest = await this.getGuidelinesManifest(workspaceId);

            if (document.type === 'visual_examples') {
                manifest.documents.push(document);
            } else {
                const existingIndex = manifest.documents.findIndex(d => d.type === document.type);
                if (existingIndex >= 0) {
                    // Delete old file to keep storage clean
                    const oldDoc = manifest.documents[existingIndex];
                    try {
                        const oldPath = `${this.basePath(workspaceId)}/brand/current/guidelines/${oldDoc.filename}`;
                        await this.deleteFile(oldPath);
                    } catch (e) {
                        console.warn("Failed to delete old guideline file", e);
                    }
                    manifest.documents[existingIndex] = document;
                } else {
                    manifest.documents.push(document);
                }
            }

            const path = `${this.basePath(workspaceId)}/brand/current/guidelines/manifest.json`;
            const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
            const storageRef = ref(storage, path);
            await uploadBytes(storageRef, blob);

        } catch (error: any) {
            throw new StorageError("Failed to update manifest", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * Get guidelines manifest
     */
    static async getGuidelinesManifest(
        workspaceId: string
    ): Promise<GuidelinesManifest> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/guidelines/manifest.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            return await response.json();
        } catch {
            return { documents: [] };
        }
    }

    /**
     * Delete guideline document
     */
    static async deleteGuidelineDocument(
        workspaceId: string,
        documentId: string
    ): Promise<void> {
        try {
            const { ref, uploadBytes } = await import("firebase/storage");
            const manifest = await this.getGuidelinesManifest(workspaceId);

            const doc = manifest.documents.find(d => d.id === documentId);
            if (!doc) throw new Error('Document not found');

            // Determine path for delete
            let path = '';
            if (doc.type === 'visual_examples') {
                path = `${this.basePath(workspaceId)}/brand/current/guidelines/visual_examples/${doc.filename}`;
            } else {
                path = `${this.basePath(workspaceId)}/brand/current/guidelines/${doc.filename}`;
            }

            await this.deleteFile(path);

            manifest.documents = manifest.documents.filter(d => d.id !== documentId);

            const manifestPath = `${this.basePath(workspaceId)}/brand/current/guidelines/manifest.json`;
            const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
            const storageRef = ref(storage, manifestPath);
            await uploadBytes(storageRef, blob);

        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to delete guideline", "DELETE_FAILED", { error: error.message });
        }
    }

    // --- PHASE 5: COMPLETE PLATFORM ---

    // 1. Integrations
    static async saveSyncStatus(
        workspaceId: string,
        integration: 'google_drive' | 'meta_business' | 'ga4',
        status: {
            last_sync: string;
            status: 'success' | 'failed' | 'in_progress';
            synced_items?: number;
            errors?: string[];
        }
    ): Promise<void> {
        try {
            const path = `${this.basePath(workspaceId)}/integrations/${integration}/sync_status.json`;
            const data: import('./types').SyncStatus = {
                ...status,
                updated_at: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(data, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, path), blob);
        } catch (error: any) {
            throw new StorageError("Failed to save sync status", "UPLOAD_FAILED", { error: error.message });
        }
    }

    static async getSyncStatus(
        workspaceId: string,
        integration: 'google_drive' | 'meta_business' | 'ga4'
    ): Promise<import('./types').SyncStatus | null> {
        try {
            const path = `${this.basePath(workspaceId)}/integrations/${integration}/sync_status.json`;
            const url = await getDownloadURL(ref(storage, path));
            const response = await fetch(url);
            return await response.json();
        } catch {
            return null;
        }
    }

    static async getAllSyncStatuses(
        workspaceId: string
    ): Promise<Record<string, import('./types').SyncStatus>> {
        const integrations: Array<'google_drive' | 'meta_business' | 'ga4'> =
            ['google_drive', 'meta_business', 'ga4'];

        const statuses: Record<string, any> = {};

        for (const integration of integrations) {
            statuses[integration] = await this.getSyncStatus(workspaceId, integration);
        }

        return statuses;
    }

    // 2. Backups
    static async createBackup(
        workspaceId: string,
        frequency: 'daily' | 'weekly',
        metadata: {
            total_files?: number;
            total_size?: number;
            collections?: string[];
        }
    ): Promise<string> {
        try {
            const date = new Date().toISOString().split('T')[0];
            const metadataPath = `${this.basePath(workspaceId)}/backups/${frequency}/${date}/metadata_snapshot.json`;

            const backupMeta: import('./types').BackupMetadata = {
                ...metadata,
                created_at: new Date().toISOString()
            };

            const metadataBlob = new Blob([JSON.stringify(backupMeta, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, metadataPath), metadataBlob);

            // Save file list dummy for now, real implementation would verify files
            const fileListPath = `${this.basePath(workspaceId)}/backups/${frequency}/${date}/file_list.txt`;
            const fileListBlob = new Blob(['Placeholder file list'], { type: 'text/plain' });
            await uploadBytes(ref(storage, fileListPath), fileListBlob);

            return `Backup created: ${date}`;
        } catch (error: any) {
            throw new StorageError("Failed to create backup", "UPLOAD_FAILED", { error: error.message });
        }
    }

    static async listBackups(
        workspaceId: string,
        frequency?: 'daily' | 'weekly'
    ): Promise<string[]> {
        try {
            const { listAll } = await import("firebase/storage");
            const basePath = frequency
                ? `${this.basePath(workspaceId)}/backups/${frequency}`
                : `${this.basePath(workspaceId)}/backups`;

            // This is a simplification; listing recursive folders in Firebase Storage is tricky.
            // We'll just list the immediate children (dates).
            const listRef = ref(storage, basePath);
            const res = await listAll(listRef);
            return res.prefixes.map(p => p.name);
        } catch {
            return [];
        }
    }

    // 3. Brand Versioning
    // --- PHASE 5: BRAND VERSION HISTORY ---

    /**
     * Create a brand version snapshot
     * Copies entire brand/current/ to brand/versions/{versionId}/
     */
    static async createBrandVersion(
        workspaceId: string,
        versionData: {
            name: string;
            description?: string;
        }
    ): Promise<import('./types').BrandVersion> {
        try {
            const { ref, uploadBytes } = await import("firebase/storage");

            const timestamp = Date.now();
            const slug = versionData.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
            const versionId = `v${timestamp}_${slug}`;

            // 1. Get current asset counts (for metadata)
            const currentState = await this.getCurrentBrandState(workspaceId);

            // 2. Create version folder & copy files
            // Copy 'current' -> 'versions/{versionId}'
            const sourcePath = `${this.basePath(workspaceId)}/brand/current`;
            const versionPath = `${this.basePath(workspaceId)}/brand/versions/${versionId}`;

            await this.copyBrandState(workspaceId, sourcePath, versionPath);

            // 3. Create version_info.json
            const versionInfo: import('./types').BrandVersion = {
                id: versionId,
                version_number: await this.getNextVersionNumber(workspaceId),
                name: versionData.name,
                description: versionData.description || '',
                created_at: new Date().toISOString(),
                created_by: 'user', // In real app, passes from auth context
                assets: {
                    logos_count: currentState.logos,
                    colors_count: currentState.colors,
                    fonts_count: currentState.fonts,
                    guidelines_count: currentState.guidelines
                },
                is_current: true
            };

            const infoPath = `${versionPath}/version_info.json`;
            const blob = new Blob([JSON.stringify(versionInfo, null, 2)], {
                type: 'application/json'
            });
            await uploadBytes(ref(storage, infoPath), blob);

            // 4. Update manifest
            await this.updateVersionsManifest(workspaceId, versionInfo);

            return versionInfo;
        } catch (error: any) {
            if (error instanceof StorageError) throw error;
            throw new StorageError("Failed to create brand version", "UPLOAD_FAILED", { error: error.message });
        }
    }

    /**
     * List all brand versions
     */
    static async listBrandVersions(
        workspaceId: string
    ): Promise<import('./types').BrandVersion[]> {
        try {
            const manifest = await this.getVersionsManifest(workspaceId);
            // Sort by created_at descending (newest first)
            return manifest.versions.sort((a, b) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );
        } catch (error) {
            console.warn('No versions found', error);
            return [];
        }
    }

    /**
     * Restore brand to a previous version
     * Backup -> Clear -> Copy
     */
    static async restoreBrandVersion(
        workspaceId: string,
        versionId: string
    ): Promise<void> {
        try {
            // Step 1: Create backup of current state
            // "Pre-restore backup"
            const backupId = await this.createBrandVersion(workspaceId, {
                name: 'Pre-restore backup',
                description: `Automatic backup before restoring to ${versionId}`
            });

            try {
                // Step 2: Clear current brand state
                await this.clearCurrentBrandState(workspaceId);

                // Step 3: Copy version to current
                const versionPath = `${this.basePath(workspaceId)}/brand/versions/${versionId}`;
                const currentPath = `${this.basePath(workspaceId)}/brand/current`;

                await this.copyBrandState(workspaceId, versionPath, currentPath);

                // Step 4: Update manifest (mark version as current)
                const manifest = await this.getVersionsManifest(workspaceId);
                manifest.versions.forEach(v => {
                    v.is_current = v.id === versionId;
                });
                manifest.current_version_id = versionId;
                await this.saveVersionsManifest(workspaceId, manifest);

            } catch (restoreError) {
                console.error("Restore failed, attempting rollback...", restoreError);
                // ROLLBACK: Try to restore from the backup we just made
                try {
                    await this.clearCurrentBrandState(workspaceId);
                    const backupPath = `${this.basePath(workspaceId)}/brand/versions/${backupId.id}`;
                    const currentPath = `${this.basePath(workspaceId)}/brand/current`;
                    await this.copyBrandState(workspaceId, backupPath, currentPath);
                    throw new Error("Restore failed. Rolled back to previous state.");
                } catch (rollbackError) {
                    console.error("CRITICAL: Rollback failed", rollbackError);
                    throw new Error("Critical Failure: Restore failed and rollback failed. Contact support.");
                }
            }

        } catch (error: any) {
            throw new StorageError(
                'Failed to restore version',
                'RESTORE_FAILED',
                { error: error.message }
            );
        }
    }

    /**
     * Get detailed information about a specific version
     */
    static async getBrandVersionDetails(
        workspaceId: string,
        versionId: string
    ): Promise<import('./types').BrandVersionDetails> {
        try {
            const versionPath = `${this.basePath(workspaceId)}/brand/versions/${versionId}`;

            // Get version_info.json
            const infoUrl = await this.getFileUrl(`${versionPath}/version_info.json`);
            const infoResponse = await fetch(infoUrl);
            const versionInfo: import('./types').BrandVersion = await infoResponse.json();

            // We need to re-construct lists from the file structure in storage
            // This mirrors the structure in 'current'

            // Logos
            const logos = await this.listVersionLogos(workspaceId, versionId);

            // Colors (JSON)
            const colors = await this.getVersionColors(workspaceId, versionId);

            // Fonts (JSON)
            const fonts = await this.getVersionFonts(workspaceId, versionId);

            // Guidelines (Manifest JSON)
            const guidelines = await this.listVersionGuidelines(workspaceId, versionId);

            return {
                ...versionInfo,
                assets_detail: {
                    logos,
                    colors,
                    fonts,
                    guidelines
                }
            };
        } catch (error: any) {
            throw StorageService.mapFirebaseError(error);
        }
    }

    /**
     * Compare two brand versions
     */
    static async compareBrandVersions(
        workspaceId: string,
        versionIdA: string,
        versionIdB: string
    ): Promise<import('./types').VersionComparison> {
        try {
            const versionA = await this.getBrandVersionDetails(workspaceId, versionIdA);
            const versionB = await this.getBrandVersionDetails(workspaceId, versionIdB);

            // Simple comparison logic (can be expanded)
            const changes: import('./types').VersionChange[] = [];

            // Compare Logos
            const logosA = versionA.assets_detail.logos;
            const logosB = versionB.assets_detail.logos;
            if (logosA.primary !== logosB.primary) changes.push({ category: 'logo', field: 'primary', before: logosA.primary, after: logosB.primary, change_type: 'modified' });
            if (logosA.secondary !== logosB.secondary) changes.push({ category: 'logo', field: 'secondary', before: logosA.secondary, after: logosB.secondary, change_type: 'modified' });

            // Compare Colors
            const colorsA = (versionA.assets_detail.colors || {}) as any;
            const colorsB = (versionB.assets_detail.colors || {}) as any;
            if (colorsA.primary !== colorsB.primary) changes.push({ category: 'color', field: 'primary', before: colorsA.primary, after: colorsB.primary, change_type: 'modified' });

            // Compare Fonts
            const fontsA = (versionA.assets_detail.fonts || {}) as any;
            const fontsB = (versionB.assets_detail.fonts || {}) as any;
            if (fontsA.primary?.name !== fontsB.primary?.name) changes.push({ category: 'font', field: 'primary', before: fontsA.primary?.name, after: fontsB.primary?.name, change_type: 'modified' });

            return {
                versionA,
                versionB,
                changes,
                has_changes: changes.length > 0
            };
        } catch (error: any) {
            throw StorageService.mapFirebaseError(error);
        }
    }

    /**
     * Delete a brand version (cannot delete current)
     */
    static async deleteBrandVersion(
        workspaceId: string,
        versionId: string
    ): Promise<void> {
        try {
            const manifest = await this.getVersionsManifest(workspaceId);
            const version = manifest.versions.find(v => v.id === versionId);

            if (version && version.is_current) {
                throw new StorageError('Cannot delete current version', 'CANNOT_DELETE_CURRENT');
            }

            // Delete storage folder
            const versionPath = `${this.basePath(workspaceId)}/brand/versions/${versionId}`;
            await this.deleteFolderRecursive(versionPath);

            // Update manifest
            manifest.versions = manifest.versions.filter(v => v.id !== versionId);
            await this.saveVersionsManifest(workspaceId, manifest);

        } catch (error: any) {
            throw StorageService.mapFirebaseError(error);
        }
    }


    /* -------------------------------------------------------------------------- */
    /*                                   HELPERS                                  */
    /* -------------------------------------------------------------------------- */

    private static async getVersionsManifest(workspaceId: string): Promise<import('./types').VersionsManifest> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/versions/manifest.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            return await response.json();
        } catch {
            return { versions: [], current_version_id: null };
        }
    }

    private static async saveVersionsManifest(workspaceId: string, manifest: import('./types').VersionsManifest) {
        const { ref, uploadBytes } = await import("firebase/storage");
        const path = `${this.basePath(workspaceId)}/brand/versions/manifest.json`;
        const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
        await uploadBytes(ref(storage, path), blob);
    }

    private static async updateVersionsManifest(workspaceId: string, newVersion: import('./types').BrandVersion) {
        const manifest = await this.getVersionsManifest(workspaceId);

        manifest.versions.forEach(v => v.is_current = false);
        manifest.versions.push({ ...newVersion, is_current: true });
        manifest.current_version_id = newVersion.id;

        // Limit to 10 versions - delete oldest NON-CURRENT
        if (manifest.versions.length > 10) {
            // Sort by date desc
            const sorted = [...manifest.versions].sort((a, b) =>
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
            );

            // Keep top 10. Identify candidates to delete (index 10+)
            const toDelete = sorted.slice(10);
            const toKeep = sorted.slice(0, 10);

            for (const version of toDelete) {
                if (!version.is_current) {
                    await this.deleteBrandVersion(workspaceId, version.id).catch(e => console.warn("Failed to cleanup old version", e));
                } else {
                    // If current is in toDelete (unlikely given sorting), keep it
                    toKeep.push(version);
                }
            }
            manifest.versions = toKeep;
        }

        await this.saveVersionsManifest(workspaceId, manifest);
    }

    private static async getCurrentBrandState(workspaceId: string) {
        // Count items in 'current' paths
        // This is an estimation/check
        try {
            const logos = await this.listLogos(workspaceId);
            const colors = await this.getBrandColors(workspaceId);
            const fonts = await this.getBrandFonts(workspaceId);
            const guidelines = await this.getGuidelinesManifest(workspaceId);
            return {
                logos: logos.length,
                colors: colors ? 1 : 0,
                fonts: fonts ? 1 : 0, // Simplified
                guidelines: guidelines.documents.length
            }
        } catch {
            return { logos: 0, colors: 0, fonts: 0, guidelines: 0 };
        }
    }

    private static async getNextVersionNumber(workspaceId: string): Promise<number> {
        const manifest = await this.getVersionsManifest(workspaceId);
        return manifest.versions.length + 1;
    }

    // --- RECURSIVE OPERATIONS ---

    private static async copyBrandState(workspaceId: string, sourcePath: string, targetPath: string) {
        const { listAll, ref, getDownloadURL, uploadBytes } = await import("firebase/storage");

        const sourceRef = ref(storage, sourcePath);
        const list = await listAll(sourceRef);

        // Files
        for (const item of list.items) {
            const url = await getDownloadURL(item);
            const response = await fetch(url);
            const blob = await response.blob();

            const targetFileRef = ref(storage, item.fullPath.replace(sourcePath, targetPath));
            await uploadBytes(targetFileRef, blob);
        }

        // Folders (Recursive)
        for (const folder of list.prefixes) {
            await this.copyBrandState(workspaceId, folder.fullPath, folder.fullPath.replace(sourcePath, targetPath));
        }
    }

    private static async clearCurrentBrandState(workspaceId: string) {
        const path = `${this.basePath(workspaceId)}/brand/current`;
        await this.deleteFolderRecursive(path);
    }

    private static async deleteFolderRecursive(path: string) {
        const { listAll, ref, deleteObject } = await import("firebase/storage");
        const folderRef = ref(storage, path);

        const list = await listAll(folderRef);

        // Delete files
        const deletePromises = list.items.map(item => deleteObject(item));
        await Promise.all(deletePromises);

        // Recurse folders
        for (const folder of list.prefixes) {
            await this.deleteFolderRecursive(folder.fullPath);
        }
    }

    // --- Version Details Loaders ---

    // Helper: List logos from a version folder
    private static async listVersionLogos(workspaceId: string, versionId: string) {
        try {
            // Mocking structure - this depends on how we stored them. 
            // In current/logos, we list files. Same in version/logos.
            const { listAll, ref, getDownloadURL } = await import("firebase/storage");
            const path = `${this.basePath(workspaceId)}/brand/versions/${versionId}/logos`;
            const list = await listAll(ref(storage, path));

            const logos: any = {}; // simplified
            if (list.items.length > 0) {
                logos.primary = await getDownloadURL(list.items[0]); // Just taking first for summary
            }
            return logos;
        } catch { return {}; }
    }

    private static async getVersionColors(workspaceId: string, versionId: string) {
        try {
            const path = `${this.basePath(workspaceId)}/brand/versions/${versionId}/colors/palette.json`;
            const url = await this.getFileUrl(path);
            const res = await fetch(url);
            return await res.json();
        } catch { return {}; }
    }

    private static async getVersionFonts(workspaceId: string, versionId: string) {
        try {
            const path = `${this.basePath(workspaceId)}/brand/versions/${versionId}/fonts/config.json`;
            const url = await this.getFileUrl(path);
            const res = await fetch(url);
            return await res.json();
        } catch { return {}; }
    }

    private static async listVersionGuidelines(workspaceId: string, versionId: string) {
        try {
            const path = `${this.basePath(workspaceId)}/brand/versions/${versionId}/guidelines/manifest.json`;
            const url = await this.getFileUrl(path);
            const res = await fetch(url);
            const data = await res.json();
            return data.documents || [];
        } catch { return []; }
    }

    // 4. Visual DNA
    static async extractVisualDNA(
        imageUrl: string
    ): Promise<Exclude<import('./types').CreativeDNA['visual_dna'], undefined>> {
        console.warn('⚠️ Visual DNA extraction is placeholder in Phase 5');
        console.warn('Future: Integrate Google Vision API or custom ML');

        return {
            dominant_colors: ['#FF5733', '#3498DB'],
            color_distribution: { '#FF5733': 0.3, '#3498DB': 0.5, 'other': 0.2 },
            composition: 'center_focused',
            style: 'minimal',
            text_ratio: 0.2,
            faces_detected: 0,
            emotion: 'neutral'
        };
    }

    static async saveCreativeWithAutoDNA(
        workspaceId: string,
        creativeId: string,
        file: File,
        basicMetadata: Partial<CreativeMetadataMinimal>
    ): Promise<import('./types').CreativeDNA> {
        // Upload banner
        const url = await this.uploadBanner(workspaceId, creativeId, file);

        // Extract DNA
        const visualDNA = await this.extractVisualDNA(url);

        const width = basicMetadata.dimensions?.width || 1200;
        const height = basicMetadata.dimensions?.height || 628;
        const aspectRatio = (width / height).toFixed(2) + ":1";

        const fullDNA: import('./types').CreativeDNA = {
            id: creativeId,
            type: 'banner',
            source: 'user_upload', // Default for this flow
            uploaded_at: new Date().toISOString(),
            file_url: url,
            dimensions: {
                width,
                height,
                aspect_ratio: aspectRatio,
                format: 'custom' // logic to detect facebook_feed etc could go here
            },
            file_size: file.size,
            content_type: 'image/jpeg', // simplified
            visual_dna: visualDNA,
            brand_compliance: {
                uses_brand_colors: true, // Placeholder detection
                uses_brand_fonts: true,
                logo_present: true,
                compliance_score: 0.95
            },
            content_tags: {
                keywords: ['auto_generated'],
                tone: 'neutral'
            },
            ...basicMetadata
        };

        await this.saveCreativeDNA(workspaceId, creativeId, fullDNA);
        return fullDNA;
    }

    // 5. A/B Testing
    static async createABTest(
        workspaceId: string,
        testId: string,
        config: Partial<import('./types').ABTestConfig>
    ): Promise<void> {
        const path = `${this.basePath(workspaceId)}/analytics/ab_tests/${testId}/config.json`;
        const data = {
            test_id: testId,
            ...config,
            created_at: new Date().toISOString(),
            status: 'active'
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        await uploadBytes(ref(storage, path), blob);
    }

    private static calculateABTestWinner(
        variantA: { impressions: number; ctr: number },
        variantB: { impressions: number; ctr: number }
    ): { winner: 'a' | 'b' | 'inconclusive'; confidence: number } {
        const minImpressions = 1000;
        if (variantA.impressions < minImpressions || variantB.impressions < minImpressions) {
            return { winner: 'inconclusive', confidence: 0 };
        }

        const aVal = variantA.ctr;
        const bVal = variantB.ctr;
        const improvement = Math.abs(aVal - bVal) / Math.min(aVal, bVal || 0.0001);

        if (improvement < 0.1) {
            return { winner: 'inconclusive', confidence: 0.5 };
        }

        return {
            winner: aVal > bVal ? 'a' : 'b',
            confidence: Math.min(improvement * 10, 0.95)
        };
    }

    static async saveABTestResults(
        workspaceId: string,
        testId: string,
        results: Omit<import('./types').ABTestResults, 'analyzed_at' | 'winner' | 'confidence_level'>
    ): Promise<void> {
        const winnerCalc = this.calculateABTestWinner(
            { impressions: results.variant_a.impressions, ctr: results.variant_a.ctr },
            { impressions: results.variant_b.impressions, ctr: results.variant_b.ctr }
        );

        const path = `${this.basePath(workspaceId)}/analytics/ab_tests/${testId}/results.json`;
        const data: import('./types').ABTestResults = {
            ...results,
            winner: winnerCalc.winner,
            confidence_level: winnerCalc.confidence,
            analyzed_at: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        await uploadBytes(ref(storage, path), blob);
    }

    static async listABTests(
        workspaceId: string
    ): Promise<Array<{ testId: string; config: import('./types').ABTestConfig }>> {
        try {
            const { listAll } = await import("firebase/storage");
            const testsPath = `${this.basePath(workspaceId)}/analytics/ab_tests`;
            const listRef = ref(storage, testsPath);
            const res = await listAll(listRef);

            return await Promise.all(
                res.prefixes.map(async (folderRef) => {
                    const testId = folderRef.name;
                    const configPath = `${testsPath}/${testId}/config.json`;
                    try {
                        const url = await getDownloadURL(ref(storage, configPath));
                        const response = await fetch(url);
                        return { testId, config: await response.json() };
                    } catch {
                        return { testId, config: {} as any };
                    }
                })
            );
        } catch { return []; }
    }

    // 6. Analytics Processing
    static async processCSV(
        workspaceId: string,
        reportId: string,
        rawCSVUrl: string
    ): Promise<{ cleaned_url: string; errors: string[] }> {
        // Placeholder for processing logic
        const cleanedPath = `${this.basePath(workspaceId)}/analytics/csv/${reportId}/processed/cleaned.csv`;
        const blob = new Blob(['cleaned_date,value\n2025-01-01,100'], { type: 'text/csv' });
        await uploadBytes(ref(storage, cleanedPath), blob);

        // Save validation errors
        const errorsPath = `${this.basePath(workspaceId)}/analytics/csv/${reportId}/validation/errors.json`;
        await uploadBytes(ref(storage, errorsPath), new Blob(['[]'], { type: 'application/json' }));

        return {
            cleaned_url: await getDownloadURL(ref(storage, cleanedPath)),
            errors: []
        };
    }

    static async generatePDFReport(
        workspaceId: string,
        reportId: string,
        pdfBlob: Blob
    ): Promise<string> {
        const pdfPath = `${this.basePath(workspaceId)}/analytics/reports/${reportId}/report.pdf`;
        await uploadBytes(ref(storage, pdfPath), pdfBlob, { contentType: 'application/pdf' });
        return await getDownloadURL(ref(storage, pdfPath));
    }

    static async saveMetaSnapshot(
        workspaceId: string,
        campaignId: string,
        snapshotData: any
    ): Promise<void> {
        const date = new Date().toISOString().split('T')[0];
        const path = `${this.basePath(workspaceId)}/analytics/meta/${campaignId}/snapshots/${date}.json`;
        const blob = new Blob([JSON.stringify(snapshotData, null, 2)], { type: 'application/json' });
        await uploadBytes(ref(storage, path), blob);
    }

    // --- MISSING HELPERS RE-IMPLEMENTED FOR PHASE 5 ---

    static async listLogos(workspaceId: string): Promise<string[]> {
        try {
            const { listAll, ref, getDownloadURL } = await import("firebase/storage");
            const path = `${this.basePath(workspaceId)}/brand/current/logos`;
            const list = await listAll(ref(storage, path));
            return Promise.all(list.items.map(item => getDownloadURL(item)));
        } catch { return []; }
    }

    static async getBrandColors(workspaceId: string): Promise<any> {
        try {
            const path = `${this.basePath(workspaceId)}/brand/current/colors/palette.json`;
            const url = await this.getFileUrl(path);
            const res = await fetch(url);
            return await res.json();
        } catch { return null; }
    }

    // Phase 6: Creative DNA
    static async getCreativeDNA(workspaceId: string, creativeId: string): Promise<import('./types').CreativeDNA | null> {
        try {
            // Path structure: /workspaces/{id}/creatives/images/{creativeId}/metadata.json
            const path = `${this.basePath(workspaceId)}/creatives/images/${creativeId}/metadata.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            if (!response.ok) throw new Error('DNA not found');
            return await response.json();
        } catch (error) {
            console.warn(`Failed to fetch DNA for ${creativeId} in workspace ${workspaceId}`, error);
            return null;
        }
    }

    // Phase 7: Performance Editor
    static async updatePerformance(
        workspaceId: string,
        creativeId: string,
        performance: {
            impressions: number;
            clicks: number;
            conversions: number;
        }
    ): Promise<import('./types').CreativeDNA> {
        try {
            const ctr = performance.impressions > 0
                ? performance.clicks / performance.impressions
                : 0;

            const conversion_rate = performance.clicks > 0
                ? performance.conversions / performance.clicks
                : 0;

            // Status logic defined by user
            let status: 'winning' | 'testing' | 'losing' = 'losing';
            if (ctr > 0.03 && performance.conversions > 10) {
                status = 'winning';
            } else if ((ctr >= 0.01 && ctr <= 0.03) || (performance.conversions >= 5 && performance.conversions <= 10)) {
                status = 'testing';
            }

            // Get existing DNA first
            // Note: In real app we might need to handle if DNA doesn't exist yet, but for now specific flow implies it does.
            const currentDNA = await this.getCreativeDNA(workspaceId, creativeId);
            if (!currentDNA) throw new Error("DNA not found to update");

            const updatedDNA = {
                ...currentDNA,
                performance: {
                    ...currentDNA.performance,
                    ...performance,
                    ctr,
                    conversion_rate,
                    status,
                    updated_at: new Date().toISOString()
                }
            };

            // Save back
            const path = `${this.basePath(workspaceId)}/creative_dna/${creativeId}.json`;
            const blob = new Blob([JSON.stringify(updatedDNA, null, 2)], { type: 'application/json' });
            await uploadBytes(ref(storage, path), blob);

            // If winning, save to training data
            if (status === 'winning') {
                await this.saveWinningCreative(workspaceId, creativeId, updatedDNA);
            }

            return updatedDNA;
        } catch (e) {
            console.error("Failed to update performance", e);
            throw e;
        }
    }

    // --- PHASE 10.1: TEXT DATA STORAGE ---

    /**
     * Analyze text content properties
     */
    private static analyzeTextContent(
        textContent: {
            headline?: string;
            body_copy?: string;
            cta_text?: string;
            additional_text?: string;
        },
        tone?: 'urgent' | 'friendly' | 'professional' | 'playful' | 'neutral'
    ): import('./types').TextAnalysis {
        // Combine all text
        const allText = [
            textContent.headline || '',
            textContent.body_copy || '',
            textContent.cta_text || '',
            textContent.additional_text || ''
        ].join(' ');

        // Word and character count
        const words = allText.trim().split(/\s+/).filter(w => w.length > 0);
        const wordCount = words.length;
        const charCount = allText.length;

        // Pattern detection
        const hasNumbers = /\d/.test(allText);
        // Basic emoji detection range
        const hasEmoji = /[\u{1F300}-\u{1F9FF}]/u.test(allText);
        const hasQuestion = /\?/.test(allText);

        // Headline analysis
        const headlineLength = textContent.headline
            ? textContent.headline.trim().split(/\s+/).filter(w => w.length > 0).length
            : 0;

        // CTA analysis
        const ctaLength = textContent.cta_text
            ? textContent.cta_text.trim().split(/\s+/).filter(w => w.length > 0).length
            : 0;

        // Sentiment detection (simple keyword-based)
        let sentiment: 'positive' | 'neutral' | 'negative' = 'neutral';
        const lowerText = allText.toLowerCase();

        const positiveWords = ['amazing', 'best', 'great', 'love', 'happy', 'free', 'new', 'save', 'win', 'exclusive', 'limited', 'bonus'];
        const negativeWords = ['bad', 'worst', 'hate', 'problem', 'issue', 'difficult', 'slow', 'error'];

        const hasPositive = positiveWords.some(w => lowerText.includes(w));
        const hasNegative = negativeWords.some(w => lowerText.includes(w));

        if (hasPositive && !hasNegative) {
            sentiment = 'positive';
        } else if (hasNegative && !hasPositive) {
            sentiment = 'negative';
        }

        return {
            word_count: wordCount,
            char_count: charCount,
            tone: tone || 'neutral',
            sentiment,
            has_numbers: hasNumbers,
            has_emoji: hasEmoji,
            has_question: hasQuestion,
            headline_length: headlineLength,
            cta_length: ctaLength
        };
    }

    /**
     * Save text/copy data for a creative with automatic analysis
     */
    static async saveCreativeTextData(
        workspaceId: string,
        creativeId: string,
        textContent: {
            headline?: string;
            body_copy?: string;
            cta_text?: string;
            additional_text?: string;
        },
        tone?: 'urgent' | 'friendly' | 'professional' | 'playful' | 'neutral'
    ): Promise<void> {
        try {
            // Analyze text properties
            const analysis = this.analyzeTextContent(textContent, tone);

            const textData: import('./types').CreativeTextData = {
                creative_id: creativeId,
                text_content: textContent,
                text_analysis: analysis,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            const path = `${this.basePath(workspaceId)}/ai/text_data/${creativeId}.json`;
            const blob = new Blob([JSON.stringify(textData, null, 2)], {
                type: 'application/json'
            });

            await uploadBytes(ref(storage, path), blob);

            console.log(`✅ Saved text data for creative ${creativeId}`);
        } catch (error: any) {
            console.error('Failed to save text data:', error);
            throw this.mapFirebaseError(error);
        }
    }

    /**
     * Get text data for a creative
     */
    static async getCreativeTextData(
        workspaceId: string,
        creativeId: string
    ): Promise<import('./types').CreativeTextData | null> {
        try {
            const path = `${this.basePath(workspaceId)}/ai/text_data/${creativeId}.json`;
            const url = await this.getFileUrl(path);
            const response = await fetch(url);
            return await response.json();
        } catch (error) {
            // console.warn(`No text data found for creative ${creativeId}`);
            return null;
        }
    }

    /**
     * Update existing text data
     */
    static async updateCreativeTextData(
        workspaceId: string,
        creativeId: string,
        textContent: {
            headline?: string;
            body_copy?: string;
            cta_text?: string;
            additional_text?: string;
        },
        tone?: 'urgent' | 'friendly' | 'professional' | 'playful' | 'neutral'
    ): Promise<void> {
        try {
            // Get existing data
            const existing = await this.getCreativeTextData(workspaceId, creativeId);

            // Merge with updates
            const merged = {
                ...existing?.text_content,
                ...textContent
            };

            // Re-analyze
            // Use existing tone if not provided
            const currentTone = tone || existing?.text_analysis.tone;
            const analysis = this.analyzeTextContent(merged, currentTone);

            const textData: import('./types').CreativeTextData = {
                creative_id: creativeId,
                text_content: merged,
                text_analysis: analysis,
                created_at: existing?.created_at || new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            const path = `${this.basePath(workspaceId)}/ai/text_data/${creativeId}.json`;
            const blob = new Blob([JSON.stringify(textData, null, 2)], {
                type: 'application/json'
            });

            await uploadBytes(ref(storage, path), blob);

            console.log(`✅ Updated text data for creative ${creativeId}`);
        } catch (error: any) {
            throw this.mapFirebaseError(error);
        }
    }

    static async saveWinningCreative(
        workspaceId: string,
        creativeId: string,
        dna: import('./types').CreativeDNA
    ): Promise<void> {
        try {
            // Get text data if exists (NEW)
            const textData = await this.getCreativeTextData(workspaceId, creativeId);

            const trainingPath = `${this.basePath(workspaceId)}/ai/training_data/winning_creatives/${creativeId}.json`;

            const trainingData = {
                creative_id: creativeId,
                saved_at: new Date().toISOString(),
                reason: 'winning_performance',
                dna: {
                    visual_dna: dna.visual_dna,
                    text_dna: textData?.text_analysis || null,  // NEW: Include text analysis
                    content_tags: dna.content_tags,
                    ai_params: dna.ai_params
                },
                text_content: textData?.text_content || null,  // NEW: Include actual text
                performance_snapshot: {
                    impressions: dna.performance?.impressions || 0,
                    clicks: dna.performance?.clicks || 0,
                    conversions: dna.performance?.conversions || 0,
                    ctr: dna.performance?.ctr || 0,
                    conversion_rate: dna.performance?.conversion_rate || 0,
                    status: dna.performance?.status || 'winning'
                }
            };

            const blob = new Blob([JSON.stringify(trainingData, null, 2)], { type: 'application/json' });
            await uploadBytes(ref(storage, trainingPath), blob);
            console.log(`✅ Saved winning creative ${creativeId} to AI training data`);
        } catch (error) {
            console.error('Failed to save to training data:', error);
            // Non-blocking
        }
    }

    // --- UTILS ---

    private static mapFirebaseError(error: any): StorageError {
        if (error instanceof StorageError) return error;

        const code = error.code || 'UNKNOWN';
        let storageCode: import('./errors').StorageErrorCode = 'UPLOAD_FAILED';

        if (code.includes('unauthorized')) storageCode = 'UNAUTHORIZED';
        else if (code.includes('not-found')) storageCode = 'NOT_FOUND';
        else if (code.includes('quota')) storageCode = 'QUOTA_EXCEEDED';

        return new StorageError(
            error.message || "Storage operation failed",
            storageCode,
            { originalError: error }
        );
    }

    // ============================================
    // CAMPAIGN MANAGEMENT (Phase 10.1a)
    // ============================================

    /**
     * Import campaign from advertising platform
     * Main orchestration function for campaign import
     */
    static async importCampaign(
        workspaceId: string,
        importData: import('./types').CampaignImportData
    ): Promise<string> {
        try {
            const campaignId = `campaign_${Date.now()}`;
            const basePath = `${this.basePath(workspaceId)}/analytics/campaigns/${campaignId}`;

            console.log(`Starting campaign import: ${campaignId}`);

            // 1. Save platform metadata
            const platformMetadata: import('./types').PlatformMetadata = {
                platform: importData.platform,
                import_date: new Date().toISOString(),
                import_method: importData.method,
                campaign_structure: this.getCampaignStructure(importData.platform),
                automation_level: importData.automation_level || 'unknown'
            };
            await this.saveJSON(`${basePath}/platform_metadata.json`, platformMetadata);

            // 2. Save campaign configuration
            const campaignConfig: import('./types').CampaignConfig = {
                name: importData.name,
                objective: importData.objective,
                budget: importData.budget,
                date_range: importData.date_range,
                status: importData.status || 'active'
            };
            await this.saveJSON(`${basePath}/campaign_config.json`, campaignConfig);

            // 3. Save targeting configuration
            await this.saveJSON(`${basePath}/targeting/audience_config.json`, importData.targeting);

            // 4. Upload and process creative assets
            if (importData.creatives && importData.creatives.length > 0) {
                const creativeIds = await this.uploadCreativeAssets(basePath, importData.creatives);
                console.log(`Uploaded ${creativeIds.length} creative assets`);
            }

            // 5. Save text variants
            await this.saveJSON(`${basePath}/texts/text_variants.json`, importData.text_variants);

            // 6. Save performance data
            await this.savePerformanceData(basePath, importData.performance);

            // 7. Generate initial insights
            // If creatives exist, they were uploaded and index saved, so let it load (undefined).
            // If no creatives (CSV), pass empty array to prevent 404 fetch.
            await this.generateCampaignInsights(
                basePath,
                importData,
                (importData.creatives && importData.creatives.length > 0) ? undefined : []
            );

            console.log(`✅ Campaign imported successfully: ${campaignId}`);
            return campaignId;

        } catch (error: any) {
            console.error('Failed to import campaign:', error);
            throw new Error(`Campaign import failed: ${error.message}`);
        }
    }

    /**
     * Delete a campaign (and all its associated data)
     */
    static async deleteCampaign(workspaceId: string, campaignId: string): Promise<void> {
        try {
            const { ref, deleteObject, listAll } = await import("firebase/storage");
            const basePath = `${this.basePath(workspaceId)}/campaigns/${campaignId}`;

            // Helper to recursively delete folder
            const deleteFolder = async (path: string) => {
                const listRef = ref(storage, path);
                const list = await listAll(listRef);

                // Delete all files
                await Promise.all(list.items.map(item => deleteObject(item)));

                // Recursively delete subfolders
                await Promise.all(list.prefixes.map(prefix => deleteFolder(prefix.fullPath)));
            };

            await deleteFolder(basePath);
            console.log(`✅ Campaign deleted: ${campaignId}`);
        } catch (error: any) {
            // If folder not found, consider it success
            if (error.code === 'storage/object-not-found') return;
            throw new StorageError(
                "Failed to delete campaign",
                "DELETE_FAILED",
                { error: error.message }
            );
        }
    }

    /**
     * Get platform-specific campaign structure
     */
    private static getCampaignStructure(platform: import('./types').AdPlatform): import('./types').CampaignStructure {
        const structures: Record<import('./types').AdPlatform, import('./types').CampaignStructure> = {
            meta: {
                level_1: 'Campaign',
                level_2: 'Ad Set',
                level_3: 'Ad'
            },
            google: {
                level_1: 'Campaign',
                level_2: 'Ad Group',
                level_3: 'Ad'
            },
            tiktok: {
                level_1: 'Campaign',
                level_2: 'Ad Group',
                level_3: 'Ad'
            },
            linkedin: {
                level_1: 'Campaign Group',
                level_2: 'Campaign',
                level_3: 'Ad'
            }
        };

        return structures[platform];
    }

    /**
     * Upload creative assets and generate metadata
     */
    private static async uploadCreativeAssets(
        basePath: string,
        creatives: import('./types').CreativeAsset[]
    ): Promise<string[]> {
        const creativeIds: string[] = [];
        const creativeIndex: import('./types').CreativeMetadata[] = [];

        for (const creative of creatives) {
            const creativeId = `creative_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            creativeIds.push(creativeId);

            // Determine file path based on type
            const fileType = creative.type === 'video' ? 'videos' : 'images';
            const extension = this.getFileExtension(creative.file.name);
            const filePath = `${basePath}/creatives/${fileType}/${creativeId}.${extension}`;

            // Upload file
            const storageRef = ref(storage, filePath);
            await uploadBytes(storageRef, creative.file);

            // Get download URL
            const downloadUrl = await getDownloadURL(storageRef);

            // Get dimensions
            const dimensions = creative.dimensions || await this.getImageDimensions(creative.file);

            // Create metadata
            const metadata: import('./types').CreativeMetadata = {
                id: creativeId,
                type: creative.type,
                file_path: filePath,
                download_url: downloadUrl,
                dimensions,
                format: creative.format,
                ai_generated: creative.ai_generated || false,
                performance_rank: null, // Will be calculated later
                uploaded_at: new Date().toISOString()
            };

            creativeIndex.push(metadata);
        }

        // Save creative index
        await this.saveJSON(`${basePath}/creatives/creative_index.json`, creativeIndex);

        return creativeIds;
    }

    /**
     * Get image dimensions from file
     */
    private static async getImageDimensions(file: File): Promise<{ width: number, height: number }> {
        return new Promise((resolve, reject) => {
            if (file.type.startsWith('video/')) {
                // For videos, return default dimensions
                resolve({ width: 1920, height: 1080 });
                return;
            }

            const img = new Image();
            const url = URL.createObjectURL(file);

            img.onload = () => {
                resolve({ width: img.width, height: img.height });
                URL.revokeObjectURL(url);
            };

            img.onerror = () => {
                reject(new Error('Failed to load image'));
                URL.revokeObjectURL(url);
            };

            img.src = url;
        });
    }

    /**
     * Save performance data
     */
    private static async savePerformanceData(
        basePath: string,
        performance: import('./types').CampaignPerformanceData
    ): Promise<void> {
        // Save overall metrics
        await this.saveJSON(`${basePath}/performance/overall_metrics.json`, performance.overall);

        // Save by placement
        if (performance.by_placement) {
            for (const [placement, metrics] of Object.entries(performance.by_placement)) {
                const safePlacement = placement.replace(/[^a-zA-Z0-9_-]/g, '_');
                await this.saveJSON(`${basePath}/performance/by_placement/${safePlacement}.json`, metrics);
            }
        }

        // Save by creative
        if (performance.by_creative) {
            for (const [creativeId, metrics] of Object.entries(performance.by_creative)) {
                await this.saveJSON(`${basePath}/performance/by_creative/${creativeId}.json`, metrics);
            }
        }

        // Save by text variant
        if (performance.by_text_variant) {
            for (const [textId, metrics] of Object.entries(performance.by_text_variant)) {
                await this.saveJSON(`${basePath}/performance/by_text_variant/${textId}.json`, metrics);
            }
        }
    }

    /**
     * Generate AI-powered insights from campaign data
     */
    private static async generateCampaignInsights(
        basePath: string,
        importData: import('./types').CampaignImportData,
        existingCreativeIndex?: import('./types').CreativeMetadata[]
    ): Promise<void> {
        try {
            console.log('Generating campaign insights...');

            // Load creative index if available and not provided
            const creativeIndex = existingCreativeIndex || await this.loadCreativeIndex(basePath);

            // Analyze performance data
            const insights: import('./types').CampaignInsights = {
                best_creative: this.findBestCreative(creativeIndex, importData.performance),
                best_primary_text: this.findBestText(importData.text_variants, importData.performance, 'primary'),
                best_headline: this.findBestText(importData.text_variants, importData.performance, 'headline'),
                best_placement: this.findBestPlacement(importData.performance),
                best_combination: this.findBestCombination(creativeIndex, importData.text_variants, importData.performance),
                recommendations: this.generateRecommendations(importData.performance, importData.platform),
                analyzed_at: new Date().toISOString()
            };

            // Save insights
            await this.saveJSON(`${basePath}/insights/ai_analysis.json`, insights);

            console.log('✅ Campaign insights generated');

        } catch (error) {
            console.error('Failed to generate insights:', error);
            // Don't throw - insights generation failure shouldn't block import
        }
    }

    /**
     * Find best performing creative
     */
    private static findBestCreative(
        creatives: import('./types').CreativeMetadata[],
        performance: import('./types').CampaignPerformanceData
    ): string | null {
        if (!performance.by_creative || creatives.length === 0) return null;

        let bestCreativeId: string | null = null;
        let bestROAS = 0;

        for (const [creativeId, metrics] of Object.entries(performance.by_creative)) {
            const roas = metrics.roas || 0;
            if (roas > bestROAS) {
                bestROAS = roas;
                bestCreativeId = creativeId;
            }
        }

        return bestCreativeId;
    }

    /**
     * Find best performing text variant
     */
    private static findBestText(
        textVariants: import('./types').PlatformTextVariants,
        performance: import('./types').CampaignPerformanceData,
        textType: 'primary' | 'headline' | 'description'
    ): string | null {
        if (!performance.by_text_variant) return null;

        // Get platform texts
        const platform = Object.keys(textVariants)[0] as import('./types').AdPlatform;
        if (!platform) return null;

        const platformTexts = textVariants[platform];
        if (!platformTexts) return null;

        // Get texts by type
        let texts: string[] = [];
        const pTexts = platformTexts as any;

        if (textType === 'primary') {
            texts = pTexts.primary_texts || pTexts.ad_texts || pTexts.intro_texts || [];
        } else if (textType === 'headline') {
            texts = pTexts.headlines || [];
        } else if (textType === 'description') {
            texts = pTexts.descriptions || [];
        }

        if (texts.length === 0) return null;

        // For now, return first text (proper matching would require text IDs in performance data)
        return texts[0] || null;
    }

    /**
     * Find best performing placement
     */
    private static findBestPlacement(performance: import('./types').CampaignPerformanceData): string | null {
        if (!performance.by_placement) return null;

        let bestPlacement: string | null = null;
        let bestCPA = Infinity;

        for (const [placement, metrics] of Object.entries(performance.by_placement)) {
            const cpa = metrics.cpa || Infinity;
            if (cpa < bestCPA) {
                bestCPA = cpa;
                bestPlacement = placement;
            }
        }

        return bestPlacement;
    }

    /**
     * Find best performing combination
     */
    private static findBestCombination(
        creatives: import('./types').CreativeMetadata[],
        textVariants: import('./types').PlatformTextVariants,
        performance: import('./types').CampaignPerformanceData
    ): import('./types').BestCombination | null {
        const bestCreative = this.findBestCreative(creatives, performance);
        const bestPlacement = this.findBestPlacement(performance);

        if (!bestCreative || !bestPlacement) return null;

        const creativePerf = performance.by_creative?.[bestCreative];

        if (!creativePerf) return null;

        return {
            creative_id: bestCreative,
            primary_text_index: 0, // Would need more sophisticated tracking
            headline_index: 0,
            placement: bestPlacement,
            performance: {
                ctr: creativePerf.ctr || 0,
                cpa: creativePerf.cpa || 0,
                roas: creativePerf.roas || 0
            }
        };
    }

    /**
     * Generate actionable recommendations
     */
    private static generateRecommendations(
        performance: import('./types').CampaignPerformanceData,
        platform: import('./types').AdPlatform
    ): string[] {
        const recommendations: string[] = [];
        const overall = performance.overall;

        // ROAS recommendations
        if (overall.roas && overall.roas > 4) {
            recommendations.push('🎉 Excellent ROAS! Consider scaling budget by 20-30%');
        } else if (overall.roas && overall.roas < 2) {
            recommendations.push('⚠️ Low ROAS. Review targeting and creative quality');
        }

        // CTR recommendations
        if (overall.ctr) {
            if (overall.ctr < 1) {
                recommendations.push('📉 Low CTR indicates creative fatigue. Refresh creatives');
            } else if (overall.ctr > 3) {
                recommendations.push('✨ Strong CTR! Creative resonating well with audience');
            }
        }

        // CPA recommendations
        if (overall.cpa) {
            if (overall.cpa > 20) {
                recommendations.push('💰 High CPA. Optimize targeting or improve landing page');
            } else if (overall.cpa < 10) {
                recommendations.push('💎 Excellent CPA! Well-optimized campaign');
            }
        }

        // Placement recommendations
        if (performance.by_placement) {
            const placements = Object.entries(performance.by_placement);
            if (placements.length > 1) {
                const sorted = placements.sort((a, b) => (a[1].cpa || Infinity) - (b[1].cpa || Infinity));
                const best = sorted[0];
                if (best[1].cpa) {
                    recommendations.push(`📍 Focus on ${best[0]} - lowest CPA at $${best[1].cpa.toFixed(2)}`);
                }
            }
        }

        // Platform-specific recommendations
        if (platform === 'meta') {
            recommendations.push('🤖 Consider testing Meta Advantage+ for better automation');
        } else if (platform === 'google') {
            recommendations.push('🚀 Try Performance Max for cross-channel optimization');
        } else if (platform === 'tiktok') {
            recommendations.push('📱 Use Smart+ for AI-powered creative optimization');
        }

        return recommendations;
    }

    /**
     * Load creative index
     */
    private static async loadCreativeIndex(basePath: string): Promise<import('./types').CreativeMetadata[]> {
        try {
            const data = await this.loadJSON<import('./types').CreativeMetadata[]>(`${basePath}/creatives/creative_index.json`);
            return data || [];
        } catch (error) {
            console.warn('No creative index found');
            return [];
        }
    }

    /**
     * Helper to save JSON data
     */
    private static async saveJSON(path: string, data: any): Promise<void> {
        const blob = new Blob([JSON.stringify(data, null, 2)], {
            type: 'application/json'
        });
        const storageRef = ref(storage, path);
        await uploadBytes(storageRef, blob);
    }

    /**
     * Helper to load JSON data
     */
    private static async loadJSON<T>(path: string): Promise<T | null> {
        try {
            const storageRef = ref(storage, path);
            const url = await getDownloadURL(storageRef);
            const response = await fetch(url);
            return await response.json();
        } catch (error) {
            return null;
        }
    }

    /**
     * Import campaign from CSV file
     */
    static async importCampaignFromCSV(
        workspaceId: string,
        platform: import('./types').AdPlatform,
        csvFile: File,
        campaignName?: string
    ): Promise<string> {
        try {
            console.log(`Importing ${platform} campaign from CSV...`);

            // Parse CSV
            const csvContent = await csvFile.text();
            const parsedData = await this.parseCSV(csvContent, platform);

            // Override campaign name if provided
            if (campaignName) {
                parsedData.campaign_name = campaignName;
            }

            // Convert to CampaignImportData format
            const importData: import('./types').CampaignImportData = {
                platform,
                method: 'csv',
                name: parsedData.campaign_name || 'Imported Campaign',
                objective: parsedData.objective || 'conversions',
                budget: parsedData.budget || { total: 0, currency: 'USD' },
                date_range: parsedData.date_range || {
                    start: new Date().toISOString(),
                    end: new Date().toISOString()
                },
                status: parsedData.status || 'ended',
                targeting: parsedData.targeting || {},
                creatives: [], // CSV doesn't include files
                text_variants: parsedData.text_variants || {},
                performance: parsedData.performance || { overall: {} },
                automation_level: this.detectAutomationLevel(parsedData.campaign_name || '', platform)
            };

            // Use main import function
            return await this.importCampaign(workspaceId, importData);

        } catch (error: any) {
            console.error('CSV import failed:', error);
            throw new Error(`Failed to import CSV: ${error.message}`);
        }
    }

    /**
     * Parse CSV based on platform
     */
    private static async parseCSV(csvContent: string, platform: import('./types').AdPlatform): Promise<any> {
        const lines = csvContent.split('\n').filter(line => line.trim());

        if (lines.length === 0) {
            throw new Error('CSV file is empty');
        }

        // Parse headers
        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));

        console.log(`Parsing ${platform} CSV with ${headers.length} columns, ${lines.length - 1} rows`);

        // Platform-specific parsing
        switch (platform) {
            case 'meta':
                return this.parseMetaCSV(lines, headers);
            case 'google':
                return this.parseGoogleCSV(lines, headers);
            case 'tiktok':
                return this.parseTikTokCSV(lines, headers);
            case 'linkedin':
                return this.parseLinkedInCSV(lines, headers);
            default:
                throw new Error(`Unsupported platform: ${platform}`);
        }
    }

    /**
     * Parse Meta Ads CSV export
     */
    private static parseMetaCSV(lines: string[], headers: string[]): any {
        const data: any = {
            campaign_name: '',
            objective: 'conversions',
            budget: { total: 0, daily: 0, currency: 'USD' },
            date_range: { start: '', end: '' },
            targeting: { meta: {} },
            text_variants: {
                meta: {
                    primary_texts: [],
                    headlines: [],
                    descriptions: [],
                    cta_buttons: []
                }
            },
            performance: {
                overall: {
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    total_spend: 0
                },
                by_placement: {},
                by_text_variant: {}
            }
        };

        // Find column indices
        const colIdx = {
            campaign: this.findColumnIndex(headers, ['Campaign name', 'Campaign', 'campaign_name']),
            primaryText: this.findColumnIndex(headers, ['Primary text', 'primary_text', 'Ad copy']),
            headline: this.findColumnIndex(headers, ['Headline', 'headline', 'Link title']),
            description: this.findColumnIndex(headers, ['Description', 'description', 'Link description']),
            placement: this.findColumnIndex(headers, ['Placement', 'placement']),
            impressions: this.findColumnIndex(headers, ['Impressions', 'impressions', 'Reach']),
            clicks: this.findColumnIndex(headers, ['Link clicks', 'Clicks', 'clicks']),
            spend: this.findColumnIndex(headers, ['Amount spent', 'Spend', 'spend', 'Cost']),
            conversions: this.findColumnIndex(headers, ['Conversions', 'conversions', 'Results']),
            startDate: this.findColumnIndex(headers, ['Start date', 'start_date', 'Reporting starts']),
            endDate: this.findColumnIndex(headers, ['End date', 'end_date', 'Reporting ends'])
        };

        console.log('Meta CSV column mapping:', colIdx);

        // Parse rows
        for (let i = 1; i < lines.length; i++) {
            const row = this.parseCSVRow(lines[i]);
            if (row.length < 3) continue; // Skip empty rows

            // Extract campaign name
            if (!data.campaign_name && colIdx.campaign >= 0 && row[colIdx.campaign]) {
                data.campaign_name = row[colIdx.campaign];
            }

            // Extract date range
            if (!data.date_range.start && colIdx.startDate >= 0 && row[colIdx.startDate]) {
                data.date_range.start = new Date(row[colIdx.startDate]).toISOString();
            }
            if (!data.date_range.end && colIdx.endDate >= 0 && row[colIdx.endDate]) {
                data.date_range.end = new Date(row[colIdx.endDate]).toISOString();
            }

            // Extract text variants
            if (colIdx.primaryText >= 0 && row[colIdx.primaryText]) {
                const text = row[colIdx.primaryText];
                if (!data.text_variants.meta.primary_texts.includes(text)) {
                    data.text_variants.meta.primary_texts.push(text);
                }
            }

            if (colIdx.headline >= 0 && row[colIdx.headline]) {
                const text = row[colIdx.headline];
                if (!data.text_variants.meta.headlines.includes(text)) {
                    data.text_variants.meta.headlines.push(text);
                }
            }

            if (colIdx.description >= 0 && row[colIdx.description]) {
                const text = row[colIdx.description];
                if (!data.text_variants.meta.descriptions.includes(text)) {
                    data.text_variants.meta.descriptions.push(text);
                }
            }

            // Aggregate overall performance
            if (colIdx.impressions >= 0) {
                data.performance.overall.impressions += this.parseNumber(row[colIdx.impressions]);
            }

            if (colIdx.clicks >= 0) {
                data.performance.overall.clicks += this.parseNumber(row[colIdx.clicks]);
            }

            if (colIdx.spend >= 0) {
                data.performance.overall.total_spend += this.parseNumber(row[colIdx.spend]);
            }

            if (colIdx.conversions >= 0) {
                data.performance.overall.conversions += this.parseNumber(row[colIdx.conversions]);
            }

            // Track by placement
            if (colIdx.placement >= 0 && row[colIdx.placement]) {
                const placement = row[colIdx.placement];
                if (!data.performance.by_placement[placement]) {
                    data.performance.by_placement[placement] = {
                        impressions: 0,
                        clicks: 0,
                        conversions: 0,
                        total_spend: 0
                    };
                }

                data.performance.by_placement[placement].impressions += this.parseNumber(row[colIdx.impressions]);
                data.performance.by_placement[placement].clicks += this.parseNumber(row[colIdx.clicks]);
                data.performance.by_placement[placement].total_spend += this.parseNumber(row[colIdx.spend]);
                data.performance.by_placement[placement].conversions += this.parseNumber(row[colIdx.conversions]);
            }
        }

        // Calculate derived metrics
        const overall = data.performance.overall;
        if (overall.clicks && overall.impressions) {
            overall.ctr = (overall.clicks / overall.impressions) * 100;
        }

        if (overall.conversions && overall.total_spend) {
            overall.cpa = overall.total_spend / overall.conversions;
        }

        if (overall.total_spend && overall.clicks) {
            overall.cpc = overall.total_spend / overall.clicks;
        }

        // Calculate placement metrics
        for (const placement in data.performance.by_placement) {
            const metrics = data.performance.by_placement[placement];
            if (metrics.clicks && metrics.impressions) {
                metrics.ctr = (metrics.clicks / metrics.impressions) * 100;
            }
            if (metrics.conversions && metrics.total_spend) {
                metrics.cpa = metrics.total_spend / metrics.conversions;
            }
        }

        // Set budget from total spend
        data.budget.total = overall.total_spend || 0;

        // Default date range if not found
        if (!data.date_range.start) {
            const endDate = new Date();
            const startDate = new Date(endDate);
            startDate.setDate(startDate.getDate() - 30);
            data.date_range.start = startDate.toISOString();
            data.date_range.end = endDate.toISOString();
        }

        console.log(`Parsed Meta CSV: ${data.text_variants.meta.primary_texts.length} texts, $${overall.total_spend.toFixed(2)} spend`);

        return data;
    }

    /**
     * Parse Google Ads CSV export
     */
    private static parseGoogleCSV(lines: string[], headers: string[]): any {
        const data: any = {
            campaign_name: '',
            objective: 'conversions',
            budget: { total: 0, currency: 'USD' },
            date_range: { start: '', end: '' },
            targeting: { google: { keywords: [], match_types: [] } },
            text_variants: {
                google: {
                    headlines: [],
                    descriptions: []
                }
            },
            performance: {
                overall: {
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    total_spend: 0
                }
            }
        };

        // Find column indices
        const colIdx = {
            campaign: this.findColumnIndex(headers, ['Campaign', 'campaign', 'Campaign name']),
            headline: this.findColumnIndex(headers, ['Headline', 'headline', 'Headline 1']),
            description: this.findColumnIndex(headers, ['Description', 'description', 'Description line 1']),
            keyword: this.findColumnIndex(headers, ['Keyword', 'keyword', 'Search term']),
            impressions: this.findColumnIndex(headers, ['Impressions', 'Impr.']),
            clicks: this.findColumnIndex(headers, ['Clicks']),
            cost: this.findColumnIndex(headers, ['Cost', 'Spend']),
            conversions: this.findColumnIndex(headers, ['Conversions', 'Conv.'])
        };

        console.log('Google CSV column mapping:', colIdx);

        // Parse rows
        for (let i = 1; i < lines.length; i++) {
            const row = this.parseCSVRow(lines[i]);
            if (row.length < 3) continue;

            // Extract campaign name
            if (!data.campaign_name && colIdx.campaign >= 0 && row[colIdx.campaign]) {
                data.campaign_name = row[colIdx.campaign];
            }

            // Extract keywords
            if (colIdx.keyword >= 0 && row[colIdx.keyword]) {
                const keyword = row[colIdx.keyword];
                if (!data.targeting.google.keywords.includes(keyword)) {
                    data.targeting.google.keywords.push(keyword);
                }
            }

            // Extract headlines
            if (colIdx.headline >= 0 && row[colIdx.headline]) {
                const text = row[colIdx.headline];
                if (!data.text_variants.google.headlines.includes(text)) {
                    data.text_variants.google.headlines.push(text);
                }
            }

            // Extract descriptions
            if (colIdx.description >= 0 && row[colIdx.description]) {
                const text = row[colIdx.description];
                if (!data.text_variants.google.descriptions.includes(text)) {
                    data.text_variants.google.descriptions.push(text);
                }
            }

            // Aggregate performance
            if (colIdx.impressions >= 0) {
                data.performance.overall.impressions += this.parseNumber(row[colIdx.impressions]);
            }

            if (colIdx.clicks >= 0) {
                data.performance.overall.clicks += this.parseNumber(row[colIdx.clicks]);
            }

            if (colIdx.cost >= 0) {
                data.performance.overall.total_spend += this.parseNumber(row[colIdx.cost]);
            }

            if (colIdx.conversions >= 0) {
                data.performance.overall.conversions += this.parseNumber(row[colIdx.conversions]);
            }
        }

        // Calculate metrics
        const overall = data.performance.overall;
        if (overall.clicks && overall.impressions) {
            overall.ctr = (overall.clicks / overall.impressions) * 100;
        }

        if (overall.conversions && overall.total_spend) {
            overall.cpa = overall.total_spend / overall.conversions;
        }

        data.budget.total = overall.total_spend || 0;

        console.log(`Parsed Google CSV: ${data.text_variants.google.headlines.length} headlines, ${data.targeting.google.keywords.length} keywords`);

        return data;
    }

    /**
     * Parse TikTok Ads CSV export
     */
    private static parseTikTokCSV(lines: string[], headers: string[]): any {
        const data: any = {
            campaign_name: '',
            objective: 'conversions',
            budget: { total: 0, currency: 'USD' },
            date_range: { start: '', end: '' },
            targeting: { tiktok: {} },
            text_variants: {
                tiktok: {
                    ad_texts: [],
                    cta_buttons: [],
                    display_name: ''
                }
            },
            performance: {
                overall: {
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    total_spend: 0
                }
            }
        };

        // Find column indices
        const colIdx = {
            campaign: this.findColumnIndex(headers, ['Campaign name', 'Campaign']),
            adText: this.findColumnIndex(headers, ['Ad text', 'Text', 'Ad copy']),
            cta: this.findColumnIndex(headers, ['CTA', 'Call to action']),
            impressions: this.findColumnIndex(headers, ['Impressions', 'Impression']),
            clicks: this.findColumnIndex(headers, ['Clicks', 'Click']),
            cost: this.findColumnIndex(headers, ['Cost', 'Spend']),
            conversions: this.findColumnIndex(headers, ['Conversions', 'Complete payment'])
        };

        console.log('TikTok CSV column mapping:', colIdx);

        // Parse rows
        for (let i = 1; i < lines.length; i++) {
            const row = this.parseCSVRow(lines[i]);
            if (row.length < 3) continue;

            if (!data.campaign_name && colIdx.campaign >= 0 && row[colIdx.campaign]) {
                data.campaign_name = row[colIdx.campaign];
            }

            if (colIdx.adText >= 0 && row[colIdx.adText]) {
                const text = row[colIdx.adText];
                if (!data.text_variants.tiktok.ad_texts.includes(text)) {
                    data.text_variants.tiktok.ad_texts.push(text);
                }
            }

            if (colIdx.cta >= 0 && row[colIdx.cta]) {
                const cta = row[colIdx.cta];
                if (!data.text_variants.tiktok.cta_buttons.includes(cta)) {
                    data.text_variants.tiktok.cta_buttons.push(cta);
                }
            }

            if (colIdx.impressions >= 0) {
                data.performance.overall.impressions += this.parseNumber(row[colIdx.impressions]);
            }

            if (colIdx.clicks >= 0) {
                data.performance.overall.clicks += this.parseNumber(row[colIdx.clicks]);
            }

            if (colIdx.cost >= 0) {
                data.performance.overall.total_spend += this.parseNumber(row[colIdx.cost]);
            }

            if (colIdx.conversions >= 0) {
                data.performance.overall.conversions += this.parseNumber(row[colIdx.conversions]);
            }
        }

        // Calculate metrics
        const overall = data.performance.overall;
        if (overall.clicks && overall.impressions) {
            overall.ctr = (overall.clicks / overall.impressions) * 100;
        }

        if (overall.conversions && overall.total_spend) {
            overall.cpa = overall.total_spend / overall.conversions;
        }

        data.budget.total = overall.total_spend || 0;

        console.log(`Parsed TikTok CSV: ${data.text_variants.tiktok.ad_texts.length} ad texts`);

        return data;
    }

    /**
     * Parse LinkedIn Ads CSV export
     */
    private static parseLinkedInCSV(lines: string[], headers: string[]): any {
        const data: any = {
            campaign_name: '',
            objective: 'leads',
            budget: { total: 0, currency: 'USD' },
            date_range: { start: '', end: '' },
            targeting: { linkedin: {} },
            text_variants: {
                linkedin: {
                    intro_texts: [],
                    headlines: []
                }
            },
            performance: {
                overall: {
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    total_spend: 0
                }
            }
        };

        // Find column indices
        const colIdx = {
            campaign: this.findColumnIndex(headers, ['Campaign name', 'Campaign']),
            introText: this.findColumnIndex(headers, ['Intro text', 'Text', 'Message']),
            headline: this.findColumnIndex(headers, ['Headline']),
            impressions: this.findColumnIndex(headers, ['Impressions']),
            clicks: this.findColumnIndex(headers, ['Clicks']),
            spent: this.findColumnIndex(headers, ['Total spent', 'Spend']),
            conversions: this.findColumnIndex(headers, ['Conversions', 'Leads'])
        };

        console.log('LinkedIn CSV column mapping:', colIdx);

        // Parse rows
        for (let i = 1; i < lines.length; i++) {
            const row = this.parseCSVRow(lines[i]);
            if (row.length < 3) continue;

            if (!data.campaign_name && colIdx.campaign >= 0 && row[colIdx.campaign]) {
                data.campaign_name = row[colIdx.campaign];
            }

            if (colIdx.introText >= 0 && row[colIdx.introText]) {
                const text = row[colIdx.introText];
                if (!data.text_variants.linkedin.intro_texts.includes(text)) {
                    data.text_variants.linkedin.intro_texts.push(text);
                }
            }

            if (colIdx.headline >= 0 && row[colIdx.headline]) {
                const text = row[colIdx.headline];
                if (!data.text_variants.linkedin.headlines.includes(text)) {
                    data.text_variants.linkedin.headlines.push(text);
                }
            }

            if (colIdx.impressions >= 0) {
                data.performance.overall.impressions += this.parseNumber(row[colIdx.impressions]);
            }

            if (colIdx.clicks >= 0) {
                data.performance.overall.clicks += this.parseNumber(row[colIdx.clicks]);
            }

            if (colIdx.spent >= 0) {
                data.performance.overall.total_spend += this.parseNumber(row[colIdx.spent]);
            }

            if (colIdx.conversions >= 0) {
                data.performance.overall.conversions += this.parseNumber(row[colIdx.conversions]);
            }
        }

        // Calculate metrics
        const overall = data.performance.overall;
        if (overall.clicks && overall.impressions) {
            overall.ctr = (overall.clicks / overall.impressions) * 100;
        }

        if (overall.conversions && overall.total_spend) {
            overall.cpa = overall.total_spend / overall.conversions;
        }

        data.budget.total = overall.total_spend || 0;

        console.log(`Parsed LinkedIn CSV: ${data.text_variants.linkedin.intro_texts.length} intro texts`);

        return data;
    }

    /**
     * Find column index by possible names
     */
    private static findColumnIndex(headers: string[], possibleNames: string[]): number {
        for (const name of possibleNames) {
            const index = headers.findIndex(h =>
                h.toLowerCase() === name.toLowerCase() ||
                h.toLowerCase().includes(name.toLowerCase())
            );
            if (index >= 0) return index;
        }
        return -1;
    }

    /**
     * Parse CSV row handling quoted values
     */
    private static parseCSVRow(row: string): string[] {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < row.length; i++) {
            const char = row[i];

            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }

        result.push(current.trim());
        return result;
    }

    /**
     * Parse number from string
     */
    private static parseNumber(value: string): number {
        if (!value) return 0;
        // Remove currency symbols, commas, etc.
        const cleaned = value.toString().replace(/[^0-9.-]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : num;
    }

    /**
     * Detect automation level from campaign name
     */
    private static detectAutomationLevel(campaignName: string, platform: import('./types').AdPlatform): import('./types').AutomationLevel {
        const name = campaignName.toLowerCase();

        // Meta
        if (platform === 'meta') {
            if (name.includes('advantage+') || name.includes('advantage plus')) {
                return 'advantage_plus';
            }
        }

        // Google
        if (platform === 'google') {
            if (name.includes('performance max') || name.includes('pmax')) {
                return 'pmax';
            }
            if (name.includes('ai max')) {
                return 'ai_max';
            }
        }

        // TikTok
        if (platform === 'tiktok') {
            if (name.includes('smart+') || name.includes('smart plus')) {
                return 'smart_plus';
            }
        }

        return 'manual';
    }

    /**
     * Load list of all campaigns in workspace
     */
    static async loadCampaignList(workspaceId: string): Promise<import('./types').CampaignSummary[]> {
        try {
            const { listAll } = await import("firebase/storage");
            const basePath = `${this.basePath(workspaceId)}/analytics/campaigns`;

            // List all campaign folders
            const listRef = ref(storage, basePath);
            const result = await listAll(listRef);

            const campaigns: import('./types').CampaignSummary[] = [];

            // Load each campaign's summary data
            // OPTIMIZATION: Use Promise.all
            await Promise.all(result.prefixes.map(async (folderRef) => {
                const campaignId = folderRef.name;

                try {
                    const config = await this.loadJSON<import('./types').CampaignConfig>(`${folderRef.fullPath}/campaign_config.json`);
                    const metadata = await this.loadJSON<import('./types').PlatformMetadata>(`${folderRef.fullPath}/platform_metadata.json`);
                    const performance = await this.loadJSON<import('./types').PerformanceMetrics>(`${folderRef.fullPath}/performance/overall_metrics.json`);

                    if (config && metadata && performance) {
                        campaigns.push({
                            id: campaignId,
                            name: config.name,
                            platform: metadata.platform,
                            objective: config.objective,
                            status: config.status,
                            date_range: config.date_range,
                            performance: {
                                spend: performance.total_spend || 0,
                                roas: performance.roas || 0,
                                conversions: performance.conversions || 0,
                                ctr: performance.ctr || 0
                            },
                            import_date: metadata.import_date,
                            automation_level: metadata.automation_level || 'unknown'
                        });
                    }
                } catch (error) {
                    console.warn(`Failed to load campaign ${campaignId}:`, error);
                }
            }));

            // Sort by import date (newest first)
            campaigns.sort((a, b) =>
                new Date(b.import_date).getTime() - new Date(a.import_date).getTime()
            );

            console.log(`Loaded ${campaigns.length} campaigns`);
            return campaigns;

        } catch (error: any) {
            console.error('Failed to load campaign list:', error);
            return [];
        }
    }

    /**
     * Load complete campaign details
     */
    static async loadCampaignDetail(
        workspaceId: string,
        campaignId: string
    ): Promise<{
        config: import('./types').CampaignConfig;
        metadata: import('./types').PlatformMetadata;
        targeting: import('./types').PlatformTargeting;
        creatives: import('./types').CreativeMetadata[];
        text_variants: import('./types').PlatformTextVariants;
        performance: import('./types').CampaignPerformanceData;
        insights: import('./types').CampaignInsights | null;
    } | null> {
        try {
            const { listAll } = await import("firebase/storage");
            const basePath = `${this.basePath(workspaceId)}/analytics/campaigns/${campaignId}`;

            const [config, metadata, targeting, creativeIndex, textVariants, overallPerf, insights] = await Promise.all([
                this.loadJSON<import('./types').CampaignConfig>(`${basePath}/campaign_config.json`),
                this.loadJSON<import('./types').PlatformMetadata>(`${basePath}/platform_metadata.json`),
                this.loadJSON<import('./types').PlatformTargeting>(`${basePath}/targeting/audience_config.json`),
                this.loadJSON<import('./types').CreativeMetadata[]>(`${basePath}/creatives/creative_index.json`),
                this.loadJSON<import('./types').PlatformTextVariants>(`${basePath}/texts/text_variants.json`),
                this.loadJSON<import('./types').PerformanceMetrics>(`${basePath}/performance/overall_metrics.json`),
                this.loadJSON<import('./types').CampaignInsights>(`${basePath}/insights/ai_analysis.json`)
            ]);

            if (!config || !metadata) {
                return null;
            }

            // Load placement performance
            const by_placement: Record<string, import('./types').PerformanceMetrics> = {};
            try {
                const placementListRef = ref(storage, `${basePath}/performance/by_placement`);
                const placementList = await listAll(placementListRef);

                for (const itemRef of placementList.items) {
                    const metrics = await this.loadJSON<import('./types').PerformanceMetrics>(itemRef.fullPath);
                    if (metrics) {
                        const placementName = itemRef.name.replace('.json', '');
                        by_placement[placementName] = metrics!;
                    }
                }
            } catch (error) {
                // No placements, that's ok
            }

            // Load creative performance
            const by_creative: Record<string, import('./types').PerformanceMetrics> = {};
            try {
                const creativeListRef = ref(storage, `${basePath}/performance/by_creative`);
                const creativeList = await listAll(creativeListRef);

                for (const itemRef of creativeList.items) {
                    const metrics = await this.loadJSON<import('./types').PerformanceMetrics>(itemRef.fullPath);
                    if (metrics) {
                        const creativeId = itemRef.name.replace('.json', '');
                        by_creative[creativeId] = metrics!;
                    }
                }
            } catch (error) {
                // No creative performance, that's ok
            }

            return {
                config: config,
                metadata: metadata,
                targeting: targeting || {},
                creatives: creativeIndex || [],
                text_variants: textVariants || {},
                performance: {
                    overall: overallPerf || {},
                    by_placement,
                    by_creative
                },
                insights: insights || null
            };

        } catch (error: any) {
            console.error(`Failed to load campaign ${campaignId}:`, error);
            return null;
        }
    }
}
