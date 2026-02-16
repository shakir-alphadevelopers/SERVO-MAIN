import React, { useEffect, useState } from 'react';
import { useUserProfile } from '@/hooks/useUserProfile';
import { getCampaign } from '@/services/campaigns';
import { Campaign } from '@/types/campaign';

import CampaignHeader from './components/CampaignHeader';
import BriefSection from './components/BriefSection';
import ReferenceSection from './components/ReferenceSection';
import DeliverableSection from './components/DeliverableSection';

import './CampaignDetailPage.scss';


interface Props {
    campaignId: string;
    onBack: () => void;
}

export default function CampaignDetailPage({ campaignId, onBack }: Props) {

    // We can assume profile is loaded if we are here (protected route)
    // but good to safety check. workspaceId is user's UID for now.
    const { profile } = useUserProfile();

    // Use activeWorkspaceId if available (for shared workspaces), otherwise fallback to uid (personal)
    const workspaceId = profile?.activeWorkspaceId || profile?.uid;

    const [campaign, setCampaign] = useState<Campaign | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    async function loadCampaign() {
        if (!campaignId || !workspaceId) return;

        try {
            setLoading(true);
            const data = await getCampaign(workspaceId, campaignId);

            if (!data) {
                setError('Campaign not found');
                return;
            }

            setCampaign(data);
        } catch (err: any) {
            console.error('Failed to load campaign:', err);
            setError('Failed to load campaign');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (workspaceId) {
            loadCampaign();
        }
    }, [campaignId, workspaceId]);

    // onBack is passed as prop

    function handleCampaignUpdate() {
        // Reload campaign after file upload/delete
        loadCampaign();
    }

    if (!profile) {
        return null; // or loading spinner
    }

    if (loading) {
        return (
            <div className="campaign-detail-skeleton">
                <div className="skeleton-header" style={{ height: '100px', background: '#f3f4f6', marginBottom: '2rem', borderRadius: '12px' }} />
                <div className="skeleton-section" style={{ height: '300px', background: '#f3f4f6', marginBottom: '1.5rem', borderRadius: '12px' }} />
                <div className="skeleton-section" style={{ height: '400px', background: '#f3f4f6', borderRadius: '12px' }} />
            </div>
        );
    }

    if (error || !campaign) {
        return (
            <div className="error-state">
                <p>{error || 'Campaign not found'}</p>
                <button onClick={onBack}>Back to Campaigns</button>
            </div>
        );
    }

    return (
        <div className="campaign-detail-page">

            <CampaignHeader
                campaign={campaign}
                onBack={onBack}
            />

            <div className="campaign-content">
                <BriefSection
                    campaign={campaign}
                    workspaceId={workspaceId}
                    userId={profile.uid}
                    onUpdate={handleCampaignUpdate}
                />

                <ReferenceSection
                    campaign={campaign}
                    workspaceId={workspaceId}
                    userId={profile.uid}
                    onUpdate={handleCampaignUpdate}
                />

                <DeliverableSection
                    campaign={campaign}
                    workspaceId={workspaceId}
                    userId={profile.uid}
                    onUpdate={handleCampaignUpdate}
                />
            </div>
        </div>
    );
}
