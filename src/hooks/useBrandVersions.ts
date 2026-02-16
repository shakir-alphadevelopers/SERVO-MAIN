import { useState, useCallback, useEffect } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { BrandVersion, BrandVersionDetails, VersionComparison } from '@/services/storage/types';
import { toast } from 'sonner';

export function useBrandVersions(workspaceId: string | null) {
    const [versions, setVersions] = useState<BrandVersion[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [restoring, setRestoring] = useState(false);

    // Load available versions
    const loadVersions = useCallback(async () => {
        if (!workspaceId) return;
        try {
            setLoading(true);
            const list = await StorageService.listBrandVersions(workspaceId);
            setVersions(list);
        } catch (error) {
            console.error('Failed to load brand versions:', error);
            // Silent error for listing, just show empty
        } finally {
            setLoading(false);
        }
    }, [workspaceId]);

    useEffect(() => {
        loadVersions();
    }, [loadVersions]);

    // Create a new version
    const createVersion = async (name: string, description?: string) => {
        if (!workspaceId) return;
        try {
            setCreating(true);
            const newVersion = await StorageService.createBrandVersion(workspaceId, { name, description });
            setVersions(prev => [newVersion, ...prev]); // Add to top
            toast.success(`Brand version "${name}" created`);
            return newVersion;
        } catch (error: any) {
            console.error('Failed to create version:', error);
            toast.error(error.message || 'Failed to create version');
            throw error;
        } finally {
            setCreating(false);
        }
    };

    // Restore a version
    const restoreVersion = async (versionId: string) => {
        if (!workspaceId) return;
        try {
            setRestoring(true);
            toast.info('Restoring brand version... This may take a moment.');

            await StorageService.restoreBrandVersion(workspaceId, versionId);

            toast.success('Brand version restored successfully');

            // Reload versions to reflect new status (current)
            await loadVersions();

            // Reload page to refresh all brand assets? 
            // Ideally we'd trigger a global refresh, but reload is safest for full reset
            window.location.reload();

        } catch (error: any) {
            console.error('Failed to restore version:', error);
            toast.error(error.message || 'Failed to restore version');
            throw error;
        } finally {
            setRestoring(false);
        }
    };

    // Delete a version
    const deleteVersion = async (versionId: string) => {
        if (!workspaceId) return;
        try {
            await StorageService.deleteBrandVersion(workspaceId, versionId);
            setVersions(prev => prev.filter(v => v.id !== versionId));
            toast.success('Version deleted');
        } catch (error: any) {
            console.error('Failed to delete version:', error);
            toast.error(error.message || 'Failed to delete version');
        }
    };

    // Get version details
    const getVersionDetails = async (versionId: string): Promise<BrandVersionDetails> => {
        if (!workspaceId) throw new Error('No workspace');
        return await StorageService.getBrandVersionDetails(workspaceId, versionId);
    };

    // Compare versions
    const compareVersions = async (versionIdA: string, versionIdB: string): Promise<VersionComparison> => {
        if (!workspaceId) throw new Error('No workspace');
        return await StorageService.compareBrandVersions(workspaceId, versionIdA, versionIdB);
    };

    return {
        versions,
        loading,
        creating,
        restoring,
        loadVersions,
        createVersion,
        restoreVersion,
        deleteVersion,
        getVersionDetails,
        compareVersions
    };
}
