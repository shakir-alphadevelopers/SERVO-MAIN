import {
    collection,
    query,
    orderBy,
    getDocs,
    limit,
    QueryConstraint
} from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign, CampaignFilters } from '@/types';

// Limit for initial fetch to prevent over-fetching
const CAMPAIGN_LIMIT = 50;

export async function getCampaigns(
    workspaceId: string,
    filters?: CampaignFilters
): Promise<Campaign[]> {

    // Base query: All campaigns from workspace, ordered by update time
    const campaignsRef = collection(db, `workspaces/${workspaceId}/campaigns`);

    // We avoid complex composite indexes by fetching recent items and filtering client-side
    // This is safer for initial deployment and avoids "Index needed" errors
    const q = query(
        campaignsRef,
        orderBy('updatedAt', 'desc'),
        limit(CAMPAIGN_LIMIT)
    );

    const snapshot = await getDocs(q);

    let campaigns = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date(data.updatedAt)
        } as Campaign;
    });

    // Client-side Filtering
    if (filters) {
        const { status, search, tags } = filters;
        const searchLower = search?.toLowerCase().trim();

        campaigns = campaigns.filter(campaign => {
            // Status Filter
            if (status && campaign.status !== status) return false;

            // Tags Filter (Array Contains)
            if (tags && tags.length > 0) {
                const hasTag = tags.some(tag => campaign.tags.includes(tag));
                if (!hasTag) return false;
            }

            // Search Filter (Name or Description)
            if (searchLower) {
                const nameMatch = campaign.name.toLowerCase().includes(searchLower);
                const descMatch = campaign.description?.toLowerCase().includes(searchLower);
                if (!nameMatch && !descMatch) return false;
            }

            return true;
        });
    }

    return campaigns;
}
