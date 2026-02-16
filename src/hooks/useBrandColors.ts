import { useState, useEffect, useCallback } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { toast } from 'sonner';

export const DEFAULT_COLORS = {
    primary: '#000000',    // Black
    secondary: '#ffffff',  // White
    accent: '#3b82f6'      // Blue-500
};

export interface BrandColors {
    primary: string;
    secondary: string;
    accent: string;
    [key: string]: string;
}

export function useBrandColors(workspaceId: string | null) {
    const [palette, setPalette] = useState<BrandColors>(DEFAULT_COLORS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadColors = useCallback(async () => {
        if (!workspaceId) return;

        try {
            setLoading(true);
            setError(null);
            const storedPalette = await StorageService.getColorPalette(workspaceId);
            if (storedPalette) {
                // Merge with defaults to ensure all keys exist
                setPalette(prev => ({ ...prev, ...storedPalette }));
            }
        } catch (err: any) {
            console.warn('Failed to load brand colors:', err);
            // Don't show error to user, just stick with defaults
        } finally {
            setLoading(false);
        }
    }, [workspaceId]);

    useEffect(() => {
        loadColors();
    }, [loadColors]);

    const isValidHex = (hex: string) => /^#[0-9A-F]{6}$/i.test(hex);

    const saveColors = async (newPalette: BrandColors) => {
        if (!workspaceId) return;

        // Validation
        if (!isValidHex(newPalette.primary)) {
            toast.error('Invalid Primary Color hex code');
            return;
        }
        if (!isValidHex(newPalette.secondary)) {
            toast.error('Invalid Secondary Color hex code');
            return;
        }
        if (newPalette.accent && !isValidHex(newPalette.accent)) {
            toast.error('Invalid Accent Color hex code');
            return;
        }

        try {
            setSaving(true);
            await StorageService.uploadColorPalette(workspaceId, newPalette);
            setPalette(newPalette);
            toast.success('Brand colors saved successfully');
        } catch (err: any) {
            console.error('Failed to save colors:', err);
            toast.error('Failed to save brand colors');
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    return {
        palette,
        loading,
        saving,
        error,
        saveColors,
        refreshColors: loadColors,
        isValidHex
    };
}
