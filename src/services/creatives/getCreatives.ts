import { collection, getDocs, query, where, orderBy, QueryConstraint } from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Creative } from '@/types'; // Assuming Creative is exported from types

export async function getCreatives(
    workspaceId: string,
    filters?: { campaignId?: string }
): Promise<Creative[]> {
    const creativesRef = collection(db, `workspaces/${workspaceId}/creatives`);

    const constraints: QueryConstraint[] = [];

    if (filters?.campaignId) {
        constraints.push(where('campaignId', '==', filters.campaignId));
    }

    // Default sort by createdAt desc
    constraints.push(orderBy('createdAt', 'desc'));

    const snapshot = await getDocs(query(creativesRef, ...constraints));

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate(),
        updatedAt: doc.data().updatedAt?.toDate()
    })) as Creative[];
}

// Also adding a helper to get a single creative which is used in createABTest
import { doc, getDoc } from 'firebase/firestore';

export async function getCreative(
    workspaceId: string,
    creativeId: string
): Promise<Creative | null> {
    const docRef = doc(db, `workspaces/${workspaceId}/creatives/${creativeId}`);
    const snapshot = await getDoc(docRef);

    if (!snapshot.exists()) return null;

    return {
        id: snapshot.id,
        ...snapshot.data(),
        createdAt: snapshot.data().createdAt?.toDate(),
        updatedAt: snapshot.data().updatedAt?.toDate()
    } as Creative;
}
