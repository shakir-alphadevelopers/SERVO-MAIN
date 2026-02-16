import {
    collection,
    doc,
    setDoc,
    serverTimestamp
} from 'firebase/firestore';
import { db } from '@/services/core/firebase';
import { Campaign, CreateCampaignInput, CampaignStatus } from '@/types';
import { CAMPAIGN_COLORS } from '@/constants/campaigns';

export async function createCampaign(
    workspaceId: string,
    userId: string,
    input: CreateCampaignInput
): Promise<Campaign> {

    if (!workspaceId) throw new Error('Workspace ID is required');

    // Use setDoc with a generated ID for better control
    const campaignRef = doc(collection(db, `workspaces/${workspaceId}/campaigns`));
    const campaignId = campaignRef.id;

    const campaignData: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'> = {
        workspaceId,
        name: input.name.trim(),
        description: input.description?.trim() || '',
        status: CampaignStatus.DRAFT,
        createdBy: userId,
        tags: input.tags || [],
        color: input.color || CAMPAIGN_COLORS[0], // Default to first color
        counts: {
            briefs: 0,
            assets: 0,
            deliverables: 0,
            comments: 0
        },
        thumbnail: null
    };

    await setDoc(campaignRef, {
        ...campaignData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    });

    return {
        id: campaignId,
        ...campaignData,
        createdAt: new Date(),
        updatedAt: new Date()
    };
}
