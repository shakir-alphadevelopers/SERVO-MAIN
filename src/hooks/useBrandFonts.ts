import { useState, useEffect, useCallback } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { toast } from 'sonner';

export const DEFAULT_FONTS = {
    heading: 'Inter',
    body: 'Inter'
};

export const SAFE_FONTS = [
    // Sans Serif
    'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins',
    'Roboto Condensed', 'Oswald', 'Raleway', 'Nunito', 'Ubuntu',
    'Rubik', 'Work Sans', 'Quicksand', 'Barlow', 'DM Sans',
    'Mukta', 'Kanit', 'PT Sans', 'Heebo', 'Mulish', 'Karla',
    'Manrope', 'Josefin Sans', 'Titillium Web', 'Hind', 'Cabin',

    // Serif
    'Playfair Display', 'Merriweather', 'Lora', 'PT Serif',
    'Noto Serif', 'Libre Baskerville', 'EB Garamond', 'Bitter',
    'Crimson Text', 'Arvo', 'Domine',

    // Display / Handwriting / Mono
    'Bebas Neue', 'Anton', 'Dancing Script', 'Pacifico', 'Lobster',
    'Abril Fatface', 'Comfortaa', 'Righteous', 'Fredoka',
    'Roboto Mono', 'Inconsolata', 'IBM Plex Mono', 'Source Code Pro'
].sort();

export interface BrandFonts {
    heading: string;
    body: string;
}

export interface FontInfo {
    name: string;
    filename: string;
    url: string;
    fileSize: number;
    uploadedAt: string;
}

export type FontType = 'primary' | 'secondary';

// This mirrors the custom_config.json structure
export interface CustomFontConfig {
    primary?: FontInfo;
    secondary?: FontInfo;
}

export function useBrandFonts(workspaceId: string | null) {
    // --- Google Fonts State (Phase 2) ---
    const [googleFonts, setGoogleFonts] = useState<BrandFonts>(DEFAULT_FONTS);
    const [googleLoading, setGoogleLoading] = useState(true);
    const [googleSaving, setGoogleSaving] = useState(false);

    // --- Custom Fonts State (Phase 3) ---
    const [customFonts, setCustomFonts] = useState<CustomFontConfig>({});
    const [customLoading, setCustomLoading] = useState(true);
    const [uploadingType, setUploadingType] = useState<FontType | null>(null);
    const [uploadProgress, setUploadProgress] = useState(0);

    const [error, setError] = useState<string | null>(null);

    // Helper to load Google Font LINK tags
    const loadGoogleFont = useCallback((fontName: string) => {
        if (!fontName) return;
        const linkId = `font-${fontName.replace(/\s+/g, '-').toLowerCase()}`;
        if (!document.getElementById(linkId)) {
            const link = document.createElement('link');
            link.id = linkId;
            link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/\s+/g, '+')}:wght@400;700&display=swap`;
            link.rel = 'stylesheet';
            document.head.appendChild(link);
        }
    }, []);

    // Helper to load Custom Font via FontFace API
    const loadCustomFontIntoDOM = useCallback(async (fontInfo: FontInfo) => {
        try {
            // Create FontFace
            const fontFace = new FontFace(fontInfo.name, `url(${fontInfo.url})`);
            // Load font
            await fontFace.load();
            // Add to document
            document.fonts.add(fontFace);
            console.log(`✅ Loaded custom font: ${fontInfo.name}`);
        } catch (err) {
            console.error(`Failed to load custom font ${fontInfo.name}:`, err);
        }
    }, []);

    const removeCustomFontFromDOM = useCallback((fontName: string) => {
        document.fonts.forEach((fontFace) => {
            if (fontFace.family === fontName) {
                document.fonts.delete(fontFace);
            }
        });
    }, []);

    // --- Load Data ---
    const loadAllFonts = useCallback(async () => {
        if (!workspaceId) return;

        try {
            setGoogleLoading(true);
            setCustomLoading(true);
            setError(null);

            // 1. Load Google Fonts Config
            const storedGoogle = await StorageService.getBrandFonts(workspaceId);
            if (storedGoogle) {
                setGoogleFonts(storedGoogle);
                loadGoogleFont(storedGoogle.heading);
                loadGoogleFont(storedGoogle.body);
            } else {
                loadGoogleFont(DEFAULT_FONTS.heading);
                loadGoogleFont(DEFAULT_FONTS.body);
            }
            setGoogleLoading(false);

            // 2. Load Custom Fonts Config
            const storedCustom = await StorageService.getCustomFontConfig(workspaceId);
            if (storedCustom) {
                setCustomFonts(storedCustom);
                if (storedCustom.primary) await loadCustomFontIntoDOM(storedCustom.primary);
                if (storedCustom.secondary) await loadCustomFontIntoDOM(storedCustom.secondary);
            }
            setCustomLoading(false);

        } catch (err: any) {
            console.warn('Failed to load brand fonts:', err);
            setGoogleLoading(false);
            setCustomLoading(false);
        }
    }, [workspaceId, loadGoogleFont, loadCustomFontIntoDOM]);

    useEffect(() => {
        loadAllFonts();
    }, [loadAllFonts]);

    // --- Google Font Actions ---
    const saveGoogleFonts = async (newFonts: BrandFonts) => {
        if (!workspaceId) return;
        try {
            setGoogleSaving(true);
            await StorageService.uploadBrandFonts(workspaceId, newFonts);
            setGoogleFonts(newFonts);
            toast.success('Standard fonts updated');
        } catch (err: any) {
            toast.error('Failed to save standard fonts');
            setError(err.message);
        } finally {
            setGoogleSaving(false);
        }
    };

    // --- Custom Font Actions ---
    const uploadCustomFont = async (type: FontType, file: File) => {
        if (!workspaceId) return;

        setUploadingType(type);
        setError(null);
        setUploadProgress(0);

        try {
            // Validate file
            const MAX_SIZE = 2 * 1024 * 1024; // 2MB
            if (file.size > MAX_SIZE) throw new Error('Font file too large (max 2MB)');

            const progressInterval = setInterval(() => {
                setUploadProgress(prev => Math.min(prev + 10, 90));
            }, 100);

            // Upload
            const url = await StorageService.uploadFont(workspaceId, file, type);

            clearInterval(progressInterval);
            setUploadProgress(100);

            // Metadata
            const fontName = file.name.replace(/\.(woff2|ttf|otf)$/i, '');
            const fontInfo: FontInfo = {
                name: fontName,
                filename: file.name,
                url,
                fileSize: file.size,
                uploadedAt: new Date().toISOString()
            };

            // Update Config
            const newConfig = { ...customFonts, [type]: fontInfo };
            await StorageService.saveCustomFontConfig(workspaceId, newConfig);

            // Update State & DOM
            setCustomFonts(newConfig);
            await loadCustomFontIntoDOM(fontInfo);

            toast.success(`${type === 'primary' ? 'Primary' : 'Secondary'} custom font uploaded!`);
            setTimeout(() => setUploadProgress(0), 500);

        } catch (err: any) {
            setError(err.message);
            toast.error(`Failed to upload font: ${err.message}`);
        } finally {
            setUploadingType(null);
        }
    };

    const deleteCustomFont = async (type: FontType) => {
        if (!workspaceId) return;
        try {
            const font = customFonts[type];
            if (!font) return;

            // Delete from storage (optional, or just remove from config?)
            // Usually better to really delete file to save space
            const ext = font.filename.split('.').pop()?.toLowerCase() || 'woff2';
            const path = `workspaces/${workspaceId}/brand/current/fonts/${type}.${ext}`;
            await StorageService.deleteFile(path);

            // Update config
            const newConfig = { ...customFonts };
            delete newConfig[type];
            await StorageService.saveCustomFontConfig(workspaceId, newConfig);

            // Update State & DOM
            setCustomFonts(newConfig);
            removeCustomFontFromDOM(font.name);

            toast.success('Custom font deleted');
        } catch (err: any) {
            toast.error('Failed to delete custom font');
        }
    };

    const downloadCustomFont = (type: FontType) => {
        const font = customFonts[type];
        if (!font) return;

        const link = document.createElement('a');
        link.href = font.url;
        link.download = font.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // --- Derived State (Priority Logic) ---
    const activeFonts = {
        heading: customFonts.primary?.name || googleFonts.heading,
        body: customFonts.secondary?.name || googleFonts.body
    };

    return {
        // Phase 2 Exports
        googleFonts: googleFonts, // Renamed from 'fonts' to be explicit
        googleLoading,
        googleSaving,
        saveGoogleFonts, // Renamed from 'saveFonts'
        availableFonts: SAFE_FONTS,
        loadGoogleFont,

        // Phase 3 Exports
        customFonts,
        customLoading,
        uploadingType,  // 'primary' | 'secondary' | null
        uploadProgress,
        uploadCustomFont,
        deleteCustomFont,
        downloadCustomFont,

        // Combined
        activeFonts, // { heading, body } - The actual font family names to use in previews
        error
    };
}
