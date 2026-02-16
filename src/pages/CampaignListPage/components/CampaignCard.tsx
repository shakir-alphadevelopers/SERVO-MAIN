import React from 'react';
import { Campaign, CampaignStatus } from '@/types/campaign';
import { STATUS_LABELS, STATUS_COLORS } from '@/constants/campaigns';
import { formatDistanceToNow } from 'date-fns';
import { Folder, FileText, Image, CheckSquare } from 'lucide-react';
import './CampaignCard.scss';

interface CampaignCardProps {
    campaign: Campaign;
    onClick: (id: string) => void;
    selectable?: boolean;
    isSelected?: boolean;
    onToggleSelect?: (id: string) => void;
}

export const CampaignCard: React.FC<CampaignCardProps> = ({
    campaign,
    onClick,
    selectable = false,
    isSelected = false,
    onToggleSelect
}) => {
    const relativeTime = formatDistanceToNow(new Date(campaign.updatedAt), { addSuffix: true });

    const handleCheckboxClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        onToggleSelect?.(campaign.id);
    };

    return (
        <div
            className={`campaign-card ${isSelected ? 'is-selected' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => onClick(campaign.id)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    onClick(campaign.id);
                }
            }}
            aria-label={`Open ${campaign.name} campaign`}
            style={{
                borderTopColor: campaign.color,
                borderColor: isSelected ? '#3b82f6' : undefined,
                backgroundColor: isSelected ? '#eff6ff' : undefined
            }}
        >
            {/* Thumbnail Area */}
            <div className="campaign-card__thumbnail">
                {selectable && (
                    <div
                        className={`campaign-select-checkbox ${isSelected ? 'checked' : ''}`}
                        onClick={handleCheckboxClick}
                        style={{
                            position: 'absolute',
                            top: '8px',
                            left: '8px',
                            zIndex: 10,
                            width: '20px',
                            height: '20px',
                            borderRadius: '4px',
                            border: '2px solid rgba(0,0,0,0.2)',
                            background: isSelected ? '#3b82f6' : 'white',
                            borderColor: isSelected ? '#3b82f6' : 'rgba(0,0,0,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease'
                        }}
                    >
                        {isSelected && <CheckSquare size={14} color="white" />}
                    </div>
                )}

                {campaign.thumbnail ? (
                    <img src={campaign.thumbnail} alt="" className="campaign-card__image" />
                ) : (
                    <div className="campaign-card__placeholder" style={{ backgroundColor: `${campaign.color}15` }}>
                        <Folder size={48} color={campaign.color} />
                    </div>
                )}
                <span
                    className={`campaign-card__status status-badge--${campaign.status}`}
                    style={{
                        backgroundColor: `${STATUS_COLORS[campaign.status]}20`,
                        color: STATUS_COLORS[campaign.status]
                    }}
                >
                    {STATUS_LABELS[campaign.status]}
                </span>
            </div>

            {/* Content Area */}
            <div className="campaign-card__content">
                <h3 className="campaign-card__title" title={campaign.name}>
                    {campaign.name}
                </h3>

                {campaign.description && (
                    <p className="campaign-card__description">
                        {campaign.description}
                    </p>
                )}

                {/* Tags */}
                {campaign.tags.length > 0 && (
                    <div className="campaign-card__tags">
                        {campaign.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="campaign-tag">{tag}</span>
                        ))}
                        {campaign.tags.length > 3 && (
                            <span className="campaign-tag__more">+{campaign.tags.length - 3}</span>
                        )}
                    </div>
                )}

                {/* Stats Grid */}
                <div className="campaign-card__stats">
                    <div className="stat-item" title="Briefs">
                        <FileText size={14} />
                        <span>{campaign.counts.briefs}</span>
                    </div>
                    <div className="stat-item" title="Assets">
                        <Image size={14} />
                        <span>{campaign.counts.assets}</span>
                    </div>
                    <div className="stat-item" title="Deliverables">
                        <CheckSquare size={14} />
                        <span>{campaign.counts.deliverables}</span>
                    </div>
                </div>

                <div className="campaign-card__footer">
                    Updated {relativeTime}
                </div>
            </div>
        </div>
    );
};
