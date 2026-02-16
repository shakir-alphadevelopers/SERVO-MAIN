import { useState, useEffect } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { CreativeDNA } from '@/services/storage/types';
import { showToast } from '@/utils/toast';

export function useCreativeDNA(initialCreativeId?: string | null) {
    const { workspaceId } = useWorkspace();

    const [dna, setDna] = useState<CreativeDNA | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (initialCreativeId) {
            loadDNA(initialCreativeId);
        }
    }, [initialCreativeId, workspaceId]);

    async function loadDNA(creativeId: string) {
        if (!workspaceId) return;

        setIsLoading(true);
        setError(null);
        setDna(null);

        try {
            console.log(`[DNA] Fetching for ID: ${creativeId} in Workspace: ${workspaceId}`);
            const data = await StorageService.getCreativeDNA(workspaceId, creativeId);

            if (data) {
                console.log(`[DNA] Found data for ${creativeId}:`, JSON.stringify(data, null, 2));
                setDna(data);
            } else {
                console.warn(`[DNA] No data returned for ${creativeId} (404 Not Found in Storage)`);
                // Don't set error, just leave DNA null so "No DNA Available" UI shows
            }
        } catch (err: any) {
            console.error('[DNA] Load Error:', err);
            const msg = err instanceof Error ? err.message : 'Unknown error loading DNA';

            // If it's a storage/permission error, show it
            // If it's just "DNA not found" thrown by service, we handle it as empty
            if (msg.includes('DNA not found') || msg.includes('not found')) {
                // Treat as empty
                console.warn('[DNA] Treated as empty due to 404');
            } else {
                setError(msg);
            }
        } finally {
            setIsLoading(false);
        }
    }

    const refreshDNA = async () => {
        if (dna) {
            await loadDNA(dna.id);
        }
    };

    return {
        dna,
        isLoading,
        error,
        loadDNA,
        refreshDNA
    };
}
