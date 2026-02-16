import {
    collection,
    query,
    where,
    orderBy,
    getDocs,
    QueryConstraint
} from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { ABTest, ABTestFilters } from '@/types';

export async function getABTests(
    workspaceId: string,
    filters?: ABTestFilters
): Promise<ABTest[]> {

    const constraints: QueryConstraint[] = [];

    // Status filter
    if (filters?.status) {
        constraints.push(where('status', '==', filters.status));
    }

    // Campaign filter
    if (filters?.campaignId) {
        constraints.push(where('campaignId', '==', filters.campaignId));
    }

    // Default sort: newest first
    constraints.push(orderBy('createdAt', 'desc'));

    const testsRef = collection(db, `workspaces/${workspaceId}/ab-tests`);
    const q = query(testsRef, ...constraints);

    const snapshot = await getDocs(q);

    let tests = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            dateRange: {
                startDate: data.dateRange.startDate.toDate(),
                endDate: data.dateRange.endDate.toDate()
            },
            createdAt: data.createdAt?.toDate(),
            startedAt: data.startedAt?.toDate(),
            completedAt: data.completedAt?.toDate()
        };
    }) as ABTest[];

    // Client-side search filter
    if (filters?.search) {
        const searchLower = filters.search.toLowerCase();
        tests = tests.filter(test =>
            test.name.toLowerCase().includes(searchLower) ||
            test.description?.toLowerCase().includes(searchLower)
        );
    }

    return tests;
}
