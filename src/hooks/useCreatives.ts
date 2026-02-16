import { useState, useEffect } from 'react';
import { getCreatives } from '@/services/creatives/getCreatives';
import { Creative } from '@/types';

export function useCreatives(workspaceId: string) {
    const [creatives, setCreatives] = useState<Creative[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        if (!workspaceId) return;
        loadCreatives();
    }, [workspaceId]);

    async function loadCreatives() {
        try {
            setLoading(true);
            const data = await getCreatives(workspaceId);
            setCreatives(data);
        } catch (err) {
            setError(err as Error);
        } finally {
            setLoading(false);
        }
    }

    return { creatives, loading, error, reload: loadCreatives };
}
