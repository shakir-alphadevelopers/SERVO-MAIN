import React from 'react';
import { Brain, Sparkles } from 'lucide-react';

interface MemoryIndicatorProps {
    memoryCount: number;
    globalCount?: number;
    className?: string;
}

export const MemoryIndicator: React.FC<MemoryIndicatorProps> = ({
    memoryCount,
    globalCount = 0,
    className = ''
}) => {
    if (memoryCount === 0 && globalCount === 0) return null;

    const titleText = `AI Context Active: Using ${memoryCount} personal preferences${globalCount > 0 ? ` and ${globalCount} global insights` : ''} to improve this result.`;

    return (
        <div
            title={titleText}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-blue-50 text-blue-600 border border-blue-100 text-xs font-medium cursor-help transition-colors hover:bg-blue-100 ${className}`}
        >
            <Brain size={12} className="text-blue-500" />
            <span>{memoryCount}</span>
            {globalCount > 0 && (
                <>
                    <span className="text-blue-300">|</span>
                    <Sparkles size={12} className="text-purple-500" />
                    <span className="text-purple-600">{globalCount}</span>
                </>
            )}
        </div>
    );
};
