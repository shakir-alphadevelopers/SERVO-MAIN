import React from 'react';
import { AlertTriangle, Ban } from 'lucide-react';
import { Safeguards } from '@/types/actionCenter';

interface SafeguardWarningsProps {
    safeguards: Safeguards;
    compact?: boolean;
}

export const SafeguardWarnings: React.FC<SafeguardWarningsProps> = ({
    safeguards,
    compact = false
}) => {
    if (!safeguards) return null;

    const { blocked, block_reason, warnings } = safeguards;

    if (blocked) {
        return (
            <div className="flex items-start gap-2 p-2 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                <Ban className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{block_reason || 'This action is blocked'}</span>
            </div>
        );
    }

    if (!warnings?.length) return null;

    if (compact) {
        return (
            <div className="flex items-center gap-1 text-amber-600">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="text-xs">{warnings.length} warning{warnings.length > 1 ? 's' : ''}</span>
            </div>
        );
    }

    return (
        <div className="space-y-1">
            {warnings.map((warning, i) => (
                <div key={i} className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-md text-amber-700 text-sm">
                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{warning}</span>
                </div>
            ))}
        </div>
    );
};
