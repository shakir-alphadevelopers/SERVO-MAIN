// src/components/features/meta/ActionCenter/CampaignGroup.tsx
// Collapsible campaign section with actions

import React from 'react';
import { ActionCenterAction } from '@/types';
import { ChevronDown, ChevronRight, Folder } from 'lucide-react';
import { ActionCard } from './ActionCard';

interface CampaignGroupProps {
    campaignName: string;
    campaignId: string;
    actions: ActionCenterAction[];
    isExpanded: boolean;
    selectedActionIds: Set<string>;
    expandedActionIds: Set<string>;
    applyingActionId: string | null;
    onToggle: () => void;
    onSelectAction: (id: string) => void;
    onExpandAction: (id: string) => void;
    onDismissAction: (id: string) => void;
    onExecuteAction: (action: ActionCenterAction, adjustedParams?: any) => Promise<void>;
}

export function CampaignGroup({
    campaignName,
    campaignId,
    actions,
    isExpanded,
    selectedActionIds,
    expandedActionIds,
    applyingActionId,
    onToggle,
    onSelectAction,
    onExpandAction,
    onDismissAction,
    onExecuteAction
}: CampaignGroupProps) {
    const selectedCount = actions.filter(a => selectedActionIds.has(a.id)).length;
    const criticalCount = actions.filter(a => a.severity === 'critical').length;

    return (
        <div className="border border-slate-200 rounded-xl mb-3 overflow-hidden bg-white">
            {/* Header */}
            <button
                onClick={onToggle}
                className="w-full flex items-center gap-3 px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                aria-expanded={isExpanded}
            >
                {/* Expand icon */}
                <div className="text-slate-400">
                    {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                    ) : (
                        <ChevronRight className="w-4 h-4" />
                    )}
                </div>

                {/* Folder icon */}
                <Folder className="w-4 h-4 text-slate-400" />

                {/* Campaign name */}
                <span className="flex-1 font-semibold text-slate-900 truncate">
                    {campaignName}
                </span>

                {/* Badges */}
                <div className="flex items-center gap-2">
                    {criticalCount > 0 && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">
                            {criticalCount} critical
                        </span>
                    )}
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-600 text-xs font-medium rounded-full">
                        {actions.length} action{actions.length !== 1 ? 's' : ''}
                    </span>
                    {selectedCount > 0 && (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">
                            {selectedCount} selected
                        </span>
                    )}
                </div>
            </button>

            {/* Content */}
            {isExpanded && (
                <div className="p-3 space-y-0 border-t border-slate-100">
                    {actions.map(action => (
                        <ActionCard
                            key={action.id}
                            action={action}
                            onExecute={onExecuteAction}
                            onDismiss={() => onDismissAction(action.id)}
                            isExecuting={applyingActionId === action.id}
                            selectable={true}
                            isSelected={selectedActionIds.has(action.id)}
                            onToggleSelection={() => onSelectAction(action.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default CampaignGroup;
