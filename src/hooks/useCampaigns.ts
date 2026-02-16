import { useState, useEffect } from 'react';
import {
    collection,
    query,
    orderBy,
    onSnapshot,
    limit
} from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign } from '@/types';

// Limit subscription to 50 items for initial scale
const CAMPAIGN_LIMIT = 50;

export function useCampaigns(workspaceId: string) {
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        if (!workspaceId) {
            setLoading(false);
            return;
        }

        setLoading(true);

        const campaignsRef = collection(db, `workspaces/${workspaceId}/campaigns`);
        // Basic real-time query - advanced filtering happens client-side for now
        const q = query(
            campaignsRef,
            orderBy('updatedAt', 'desc'),
            limit(CAMPAIGN_LIMIT)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const data = snapshot.docs.map(doc => {
                    const d = doc.data();
                    return {
                        id: doc.id,
                        ...d,
                        createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt),
                        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(d.updatedAt)
                    } as Campaign;
                });

                setCampaigns(data);
                setLoading(false);
            },
            (err) => {
                console.error('Error fetching campaigns:', err);
                setError(err as Error);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [workspaceId]);

    return { campaigns, loading, error };
}
