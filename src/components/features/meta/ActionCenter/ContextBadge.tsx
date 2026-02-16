
import React from 'react';
import { BadgeDollarSign, Layers, Megaphone } from 'lucide-react';
import { ActionContext } from '../../../../types';

interface ContextBadgeProps {
    context: ActionContext;
}

export const ContextBadge: React.FC<ContextBadgeProps> = ({ context }) => {
    const {
        campaign_name,
        adset_name,
        budget_level,
        budget_optimization
    } = context;

    return (
        <div className="flex items-center flex-wrap gap-2 text-xs text-gray-500 mt-1">
            {/* Hierarchy Path */}
            <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span className="font-medium text-gray-700 truncate max-w-[200px]" title={campaign_name}>
                    {campaign_name}
                </span>

                {adset_name && (
                    <>
                        <span className="text-gray-400">›</span>
                        <span className="truncate max-w-[150px]" title={adset_name}>
                            {adset_name}
                        </span>
                    </>
                )}
            </div>

            {/* Budget Level Badge */}
            <div
                className={`
          flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border
          ${budget_optimization === 'CBO'
                        ? 'bg-purple-50 text-purple-700 border-purple-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'}
        `}
                title={`Budget is controlled at the ${budget_level} level (${budget_optimization})`}
            >
                <BadgeDollarSign className="w-3 h-3" />
                {budget_optimization}
            </div>
        </div>
    );
};
