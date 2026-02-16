// src/components/shared/ai/AILearningIndicator.tsx
// Visual indicator showing AI learning status and latest insights

import React, { useState, useEffect } from 'react';
import { Brain, Sparkles, BookOpen, Lightbulb, CheckCircle2 } from 'lucide-react';
import { AIMemorySummary, AIMemoryCategory, LearningEvent } from '@/types/ai';

interface AILearningIndicatorProps {
    memorySummary: AIMemorySummary | null;
    lastLearningEvent: LearningEvent | null;
    isLearning: boolean;
    language?: 'ENG' | 'LV';
    className?: string;
}

const CATEGORY_ICONS: Record<AIMemoryCategory, React.ReactNode> = {
    style_preference: <Sparkles className="w-3 h-3" />,
    business_context: <BookOpen className="w-3 h-3" />,
    correction: <CheckCircle2 className="w-3 h-3" />,
    insight: <Lightbulb className="w-3 h-3" />,
    pattern: <Brain className="w-3 h-3" />,
};

const CATEGORY_LABELS: Record<string, Record<AIMemoryCategory, string>> = {
    ENG: {
        style_preference: 'Style',
        business_context: 'Business',
        correction: 'Correction',
        insight: 'Insight',
        pattern: 'Pattern',
    },
    LV: {
        style_preference: 'Stils',
        business_context: 'Bizness',
        correction: 'Korekcija',
        insight: 'Atziņa',
        pattern: 'Modelis',
    },
};

export const AILearningIndicator: React.FC<AILearningIndicatorProps> = ({
    memorySummary,
    lastLearningEvent,
    isLearning,
    language = 'ENG',
    className = '',
}) => {
    const [showPulse, setShowPulse] = useState(false);
    const isLV = language === 'LV';

    // Trigger pulse animation when new learning event occurs
    useEffect(() => {
        if (lastLearningEvent) {
            setShowPulse(true);
            const timer = setTimeout(() => setShowPulse(false), 2000);
            return () => clearTimeout(timer);
        }
    }, [lastLearningEvent]);

    const t = {
        title: isLV ? 'AI Mācās' : 'AI Learning',
        fromExperience: isLV ? 'no Tavas pieredzes' : 'from your experience',
        memories: isLV ? 'atmiņas' : 'memories',
        latestInsight: isLV ? 'Pēdējā atziņa' : 'Latest insight',
        noMemories: isLV ? 'Vēl nav atmiņu' : 'No memories yet',
        learning: isLV ? 'Mācās...' : 'Learning...',
    };

    if (!memorySummary && !isLearning) {
        return null;
    }

    return (
        <div
            className={`
        relative overflow-hidden
        bg-gradient-to-br from-purple-50 to-indigo-50 
        border border-purple-200/50 rounded-2xl p-4
        transition-all duration-500
        ${showPulse ? 'ring-2 ring-purple-400 ring-offset-2' : ''}
        ${className}
      `}
        >
            {/* Animated background */}
            {isLearning && (
                <div className="absolute inset-0 bg-gradient-to-r from-purple-100/50 via-indigo-100/50 to-purple-100/50 animate-pulse" />
            )}

            <div className="relative flex items-start gap-3">
                {/* Brain Icon */}
                <div className={`
          w-10 h-10 rounded-xl flex items-center justify-center
          bg-gradient-to-br from-purple-500 to-indigo-600 text-white
          ${isLearning ? 'animate-pulse' : ''}
        `}>
                    <Brain className="w-5 h-5" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-slate-900 text-sm">
                            {t.title}
                        </span>
                        {isLearning && (
                            <span className="text-xs text-purple-600 animate-pulse">
                                {t.learning}
                            </span>
                        )}
                    </div>

                    {memorySummary?.totalRecent ? (
                        <>
                            <p className="text-xs text-slate-600 mb-2">
                                {memorySummary.totalRecent} {t.memories} {t.fromExperience}
                            </p>

                            {/* Category Pills */}
                            <div className="flex flex-wrap gap-1.5 mb-2">
                                {Object.entries(memorySummary.byCategory).map(([category, count]) => (
                                    <span
                                        key={category}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 
                      bg-white/80 border border-purple-200/50 rounded-full
                      text-xs font-medium text-purple-700"
                                    >
                                        {CATEGORY_ICONS[category as AIMemoryCategory]}
                                        {CATEGORY_LABELS[language][category as AIMemoryCategory]} ({count})
                                    </span>
                                ))}
                            </div>

                            {/* Latest Memory Preview */}
                            {memorySummary.latestMemory && (
                                <div className="text-xs text-slate-500 italic truncate">
                                    <span className="font-medium text-purple-600">{t.latestInsight}:</span>{' '}
                                    {memorySummary.latestMemory.preview}
                                </div>
                            )}
                        </>
                    ) : (
                        <p className="text-xs text-slate-500">{t.noMemories}</p>
                    )}
                </div>
            </div>

            {/* Learning Sparkle Effect */}
            {showPulse && (
                <div className="absolute top-2 right-2">
                    <Sparkles className="w-4 h-4 text-purple-500 animate-ping" />
                </div>
            )}
        </div>
    );
};

export default AILearningIndicator;
