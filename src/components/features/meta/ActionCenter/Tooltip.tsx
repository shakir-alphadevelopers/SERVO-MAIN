// src/components/features/meta/ActionCenter/Tooltip.tsx
// Contextual tooltips that show once per element

import React, { useState, useEffect, useRef } from 'react';
import { useOnboarding } from '@/hooks/useOnboarding';
import { useAnalytics } from '@/hooks/useAnalytics';

interface TooltipProps {
    id: string;
    content: string;
    position?: 'top' | 'bottom' | 'left' | 'right';
    children: React.ReactNode;
    showOnce?: boolean;
    delay?: number;
}

// Predefined tooltips for Action Center
export const TOOLTIPS = {
    confidence_bar: {
        id: 'tooltip_confidence',
        content: 'This shows how certain AI is about this recommendation'
    },
    checkbox: {
        id: 'tooltip_checkbox',
        content: 'Select multiple actions to apply them together'
    },
    expand_button: {
        id: 'tooltip_expand',
        content: 'Click to see why this was recommended',
        showOnce: false  // Always show this tooltip
    },
    impact_simulator: {
        id: 'tooltip_impact',
        content: 'See how your metrics will change before applying'
    }
} as const;

export function Tooltip({
    id,
    content,
    position = 'top',
    children,
    showOnce = true,
    delay = 500
}: TooltipProps) {
    const [isVisible, setIsVisible] = useState(false);
    const [hasShown, setHasShown] = useState(false);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);
    const { hasSeenTooltip, markTooltipSeen } = useOnboarding();
    const { trackTooltipViewed } = useAnalytics();

    // Check if already seen
    const alreadySeen = showOnce && hasSeenTooltip(id);

    const handleMouseEnter = () => {
        // alreadySeen only blocks if showOnce is true AND user clicked 'Got it'
        if (alreadySeen) return;

        timeoutRef.current = setTimeout(() => {
            setIsVisible(true);
            setHasShown(true);
            trackTooltipViewed(id);
        }, delay);
    };

    const handleMouseLeave = () => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }
        setIsVisible(false);
        // Don't set hasShown here - allow tooltip to show again on next hover
    };

    const handleDismiss = () => {
        setIsVisible(false);
        if (showOnce) {
            markTooltipSeen(id);
        }
    };

    // Cleanup
    useEffect(() => {
        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    // Position styles
    const positionStyles: Record<string, React.CSSProperties> = {
        top: { bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '8px' },
        bottom: { top: '100%', left: '50%', transform: 'translateX(-50%)', marginTop: '8px' },
        left: { right: '100%', top: '50%', transform: 'translateY(-50%)', marginRight: '8px' },
        right: { left: '100%', top: '50%', transform: 'translateY(-50%)', marginLeft: '8px' }
    };

    const arrowStyles: Record<string, React.CSSProperties> = {
        top: { bottom: '-6px', left: '50%', transform: 'translateX(-50%) rotate(45deg)' },
        bottom: { top: '-6px', left: '50%', transform: 'translateX(-50%) rotate(45deg)' },
        left: { right: '-6px', top: '50%', transform: 'translateY(-50%) rotate(45deg)' },
        right: { left: '-6px', top: '50%', transform: 'translateY(-50%) rotate(45deg)' }
    };

    return (
        <div
            className="relative inline-block"
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onFocus={handleMouseEnter}
            onBlur={handleMouseLeave}
        >
            {children}

            {isVisible && (
                <div
                    className="absolute z-50 w-64 p-3 bg-slate-900 text-white text-sm rounded-lg shadow-lg animate-in fade-in zoom-in-95 duration-150"
                    style={positionStyles[position]}
                    role="tooltip"
                >
                    {/* Arrow */}
                    <div
                        className="absolute w-3 h-3 bg-slate-900"
                        style={arrowStyles[position]}
                    />

                    {/* Content */}
                    <p className="relative z-10">{content}</p>

                    {/* Dismiss button */}
                    <button
                        onClick={handleDismiss}
                        className="relative z-10 mt-2 text-xs text-blue-300 hover:text-blue-200 font-medium"
                    >
                        Got it
                    </button>
                </div>
            )}
        </div>
    );
}

export default Tooltip;
