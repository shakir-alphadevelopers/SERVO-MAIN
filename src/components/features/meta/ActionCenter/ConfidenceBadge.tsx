import React from 'react';
import { Tooltip } from './Tooltip';
import { ConfidenceLevel } from '@/types/actionCenter';

interface ConfidenceBadgeProps {
    score: number;
    level: ConfidenceLevel;
    reasoning?: string;
    showTooltip?: boolean;
}

const CONFIDENCE_COLORS = {
    HIGH: 'bg-green-100 text-green-800 border-green-200',
    MEDIUM: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    LOW: 'bg-gray-100 text-gray-600 border-gray-200'
};

const CONFIDENCE_ICONS = {
    HIGH: '✓',
    MEDIUM: '◐',
    LOW: '○'
};

export const ConfidenceBadge: React.FC<ConfidenceBadgeProps> = ({
    score,
    level,
    reasoning,
    showTooltip = true
}) => {
    const badge = (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${CONFIDENCE_COLORS[level]}`}>
            <span>{CONFIDENCE_ICONS[level]}</span>
            <span>{level}</span>
            <span className="opacity-60">({Math.round(score * 100)}%)</span>
        </span>
    );

    if (!showTooltip || !reasoning) return badge;

    return (
        <Tooltip id={`confidence-${score}`} content={reasoning} showOnce={false}>
            {badge}
        </Tooltip>
    );
};
