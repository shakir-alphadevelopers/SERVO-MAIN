import { useState, useEffect } from 'react';
import {
    collection,
    query,
    orderBy,
    onSnapshot
} from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { ABTest } from '@/types';

export function useABTests(workspaceId: string) {
    const [tests, setTests] = useState<ABTest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        if (!workspaceId) return;

        const testsRef = collection(db, `workspaces/${workspaceId}/ab-tests`);
        const q = query(testsRef, orderBy('createdAt', 'desc'));

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const data = snapshot.docs.map(doc => {
                    const d = doc.data();
                    return {
                        id: doc.id,
                        ...d,
                        dateRange: {
                            startDate: d.dateRange.startDate?.toDate(),
                            endDate: d.dateRange.endDate?.toDate()
                        },
                        createdAt: d.createdAt?.toDate(),
                        startedAt: d.startedAt?.toDate(),
                        completedAt: d.completedAt?.toDate()
                    };
                }) as ABTest[];

                setTests(data);
                setLoading(false);
            },
            (err) => {
                console.error('Error fetching A/B tests:', err);
                setError(err as Error);
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [workspaceId]);

    return { tests, loading, error };
}
