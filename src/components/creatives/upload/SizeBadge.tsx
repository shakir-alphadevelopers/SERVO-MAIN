import React from 'react';
import { Badge } from '@/components/shared/ui/UIComponents'; // Assuming this exists or using standard Tailwind
import { Info, AlertCircle } from 'lucide-react';
import * as Tooltip from '@radix-ui/react-tooltip'; // Assuming Radix or similar is used, or basic title logic
import { SizeClassification } from '@/services/storage/types';

interface SizeBadgeProps {
    sizeInfo: SizeClassification;
    dimensions: { width: number; height: number };
}

export function SizeBadge({ sizeInfo, dimensions }: SizeBadgeProps) {
    const displayText = sizeInfo.tier === 1 || sizeInfo.tier === 2
        ? `${dimensions.width}x${dimensions.height} • ${sizeInfo.name}`
        : `${dimensions.width}x${dimensions.height} • Custom`;

    const badgeStyle = {
        backgroundColor: sizeInfo.badge_color,
        color: 'white',
        // basic badge styling
    };

    const Content = (
        <div
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide shadow-sm"
            style={badgeStyle}
        >
            {displayText}
            {(sizeInfo.note || sizeInfo.warning) && (
                <span>
                    {sizeInfo.warning ? (
                        <AlertCircle className="w-3 h-3 inline" />
                    ) : (
                        <Info className="w-3 h-3 inline" />
                    )}
                </span>
            )}
        </div>
    );

    if (sizeInfo.note || sizeInfo.warning) {
        return (
            <Tooltip.Provider>
                <Tooltip.Root>
                    <Tooltip.Trigger asChild>
                        {Content}
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                        <Tooltip.Content className="z-50 px-3 py-2 text-xs text-white bg-slate-900 rounded-lg shadow-xl" sideOffset={5}>
                            {sizeInfo.warning || sizeInfo.note}
                            <Tooltip.Arrow className="fill-slate-900" />
                        </Tooltip.Content>
                    </Tooltip.Portal>
                </Tooltip.Root>
            </Tooltip.Provider>
        );
    }

    return Content;
}
