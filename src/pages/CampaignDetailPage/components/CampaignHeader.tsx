import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { deleteCampaign } from '@/services/campaigns';
import { Campaign, CampaignStatus } from '@/types/campaign';
import { formatDistanceToNow } from 'date-fns';
import EditCampaignModal from './EditCampaignModal';

interface Props {
    campaign: Campaign;
    onBack: () => void;
}

const STATUS_LABELS = {
    [CampaignStatus.DRAFT]: 'Draft',
    [CampaignStatus.ACTIVE]: 'Active',
    [CampaignStatus.REVIEW]: 'In Review',
    [CampaignStatus.COMPLETED]: 'Completed',
    [CampaignStatus.ARCHIVED]: 'Archived'
};

export default function CampaignHeader({ campaign, onBack }: Props) {
    const navigate = useNavigate();
    const [showEditModal, setShowEditModal] = useState(false);

    const updatedAt = campaign.updatedAt instanceof Date
        ? campaign.updatedAt
        : new Date(campaign.updatedAt);

    // Safety check for workspaceId
    const workspaceId = campaign.workspaceId;

    async function handleDelete() {
        if (window.confirm("Are you sure you want to delete this campaign? This cannot be undone.")) {
            if (workspaceId) {
                try {
                    await deleteCampaign(workspaceId, campaign.id);
                    navigate('/campaigns');
                } catch (e) {
                    console.error(e);
                    alert("Failed to delete campaign");
                }
            }
        }
    }

    return (
        <header className="campaign-header">
            <button className="back-button" onClick={onBack}>
                ← Back to Campaigns
            </button>

            <div className="campaign-title-row">
                <h1>{campaign.name}</h1>

                <div className="actions">
                    <button className="btn-secondary" onClick={() => setShowEditModal(true)}>Edit</button>
                    <button
                        className="btn-secondary delete-campaign-btn"
                        onClick={handleDelete}
                        title="Delete Campaign"
                        style={{ color: '#ef4444', borderColor: '#fee2e2', background: '#fef2f2' }}
                    >
                        🗑 Delete
                    </button>
                </div>
            </div>

            <div className="campaign-meta">
                <span className={`status-badge status-badge--${campaign.status}`}>
                    {STATUS_LABELS[campaign.status]}
                </span>
                <span className="updated">
                    Updated {formatDistanceToNow(updatedAt, { addSuffix: true })}
                </span>

                {/* Visual color indicator if exists */}
                {campaign.color && (
                    <span style={{
                        display: 'inline-block',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        backgroundColor: campaign.color,
                        marginLeft: '8px'
                    }} title="Campaign Color tag" />
                )}
            </div>

            {campaign.tags && campaign.tags.length > 0 && (
                <div className="campaign-tags">
                    {campaign.tags.map(tag => (
                        <span key={tag} className="tag">{tag}</span>
                    ))}
                </div>
            )}

            {showEditModal && (
                <EditCampaignModal
                    campaign={campaign}
                    onClose={() => setShowEditModal(false)}
                    onUpdate={() => window.location.reload()} // For MVP refresh
                />
            )}
        </header>
    );
}
