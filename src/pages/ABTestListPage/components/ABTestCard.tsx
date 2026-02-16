import React from 'react';
import { Calendar, TrendingUp } from 'lucide-react';
import { ABTest } from '@/types';
import { formatDateRange, calculateDuration } from '@/utils/dateHelpers';
import { STATUS_COLORS, STATUS_LABELS, METRIC_INFO } from '@/constants/ab-tests';

interface Props {
    test: ABTest;
}

export default function ABTestCard({ test }: Props) {
    const { variants, metric, status, dateRange, createdAt } = test;
    const duration = calculateDuration(dateRange.startDate, dateRange.endDate);

    const metricInfo = METRIC_INFO[metric];

    return (
        <div className="ab-test-card">
            <div className="card-header">
                <div className="status-badge" style={{ backgroundColor: `${STATUS_COLORS[status]}15`, color: STATUS_COLORS[status] }}>
                    <span className="dot" style={{ backgroundColor: STATUS_COLORS[status] }}></span>
                    {STATUS_LABELS[status]}
                </div>
                <span className="date-info">
                    {calculateDuration(new Date(), dateRange.endDate) > 0 ? `${calculateDuration(new Date(), dateRange.endDate)} days left` : 'Ended'}
                </span>
            </div>

            <h3>{test.name}</h3>
            {test.description && <p className="description">{test.description}</p>}

            <div className="variants-preview">
                <div className="variant">
                    <div className="variant-label">A</div>
                    <div className="variant-thumb" style={{ backgroundImage: `url(${variants.variantA.thumbnail})` }}></div>
                </div>
                <div className="vs-badge">VS</div>
                <div className="variant">
                    <div className="variant-label">B</div>
                    <div className="variant-thumb" style={{ backgroundImage: `url(${variants.variantB.thumbnail})` }}></div>
                </div>
            </div>

            <div className="card-footer">
                <div className="metric-info">
                    <TrendingUp size={14} />
                    <span>Optimizing for <strong>{metricInfo?.name || metric}</strong></span>
                </div>
                <div className="duration-info">
                    <Calendar size={14} />
                    <span>{duration} days</span>
                </div>
            </div>
        </div>
    );
}
