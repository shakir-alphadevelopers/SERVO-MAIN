import React, { useState } from 'react';
import { FeedbackButtons } from '@/components/features/learning/FeedbackButtons';
import { MessageSquarePlus, Save, Check } from 'lucide-react';
import { saveAnalysisMemory, MemoryScope } from '@/services/core/learningService';

interface FeedbackWrapperProps {
    children: React.ReactNode;
    data: any;
    context: string;
    type: string; // 'csv', 'meta', 'strategy', etc.
    className?: string;
    onFeedback?: (success: boolean) => void;
    // NEW Props
    scope?: MemoryScope;
    workspaceId?: string;
    fileName?: string;
    isAnalysisComplete?: boolean;
}

/**
 * Universal wrapper that adds AI Feedback Controls (Like/Dislike/Teach)
 * to any analysis view.
 */
export const FeedbackWrapper: React.FC<FeedbackWrapperProps> = ({
    children,
    data,
    context,
    type,
    className = '',
    onFeedback,
    scope = 'user',
    workspaceId,
    fileName,
    isAnalysisComplete = true // Default to true for backward compat
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isSaved, setIsSaved] = useState(false);

    // Convert data to string for the learning system
    const outputString = typeof data === 'string'
        ? data
        : JSON.stringify(data, null, 2);

    return (
        <div className={`relative group ${className}`}>
            {/* Main Content */}
            <div className="min-h-[200px]">
                {children}
            </div>

            {/* Feedback Controls - Only show when complete */}
            {isAnalysisComplete && (
                <div className="mt-8 border-t border-slate-100 pt-4 flex flex-col items-center gap-3">

                    {/* Save to Memory Button (New) */}
                    {!isExpanded && !isSaved && (
                        <button
                            onClick={async () => {
                                setIsSaving(true);

                                // Extract real insights from data
                                const extractedKeyPoints = data?.strategic_grid
                                    ?.filter((s: any) => s.impact === 'High')
                                    ?.slice(0, 3)
                                    ?.map((s: any) => s.title || s.recommendation)
                                    || [];

                                const extractedWhatWorks = data?.deepInsights
                                    ?.filter((i: any) => i.insightType === 'DRIVER')
                                    ?.slice(0, 3)
                                    ?.map((i: any) => i.title)
                                    || [];

                                await saveAnalysisMemory({
                                    workspaceId,
                                    scope,
                                    analysisType: type,
                                    fileName,
                                    consolidatedInsights: {
                                        summary: data?.executive_verdict?.summary || data?.executive_verdict?.headline || (typeof data === 'string' ? data.substring(0, 100) : "Analysis Result"),
                                        recommendation: data?.executive_verdict?.micro_bridge || "Apply strategic recommendations",
                                        keyPoints: extractedKeyPoints,
                                        whatWorks: extractedWhatWorks
                                    },
                                    keyMetrics: data?.key_metrics || data?.truthMetrics,
                                    score: typeof data?.integrated_score === 'number'
                                        ? data.integrated_score
                                        : data?.integrated_score?.aisScore
                                });
                                setIsSaving(false);
                                setIsSaved(true);
                                setTimeout(() => setIsSaved(false), 3000);
                            }}
                            disabled={isSaving}
                            className="flex items-center gap-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors text-sm px-4 py-2 rounded-full font-medium"
                        >
                            {isSaving ? <span className="animate-spin">⏳</span> : isSaved ? <Check size={16} /> : <Save size={16} />}
                            {isSaving ? 'Saving...' : isSaved ? 'Saved to Memory' : 'Save to AI Memory'}
                        </button>
                    )}

                    {!isExpanded ? (
                        <button
                            onClick={() => setIsExpanded(true)}
                            className="flex items-center gap-2 text-slate-400 hover:text-indigo-600 transition-colors text-sm px-4 py-2 rounded-full hover:bg-slate-50"
                        >
                            <MessageSquarePlus size={16} />
                            <span className="font-medium">Rate Analysis</span>
                        </button>
                    ) : (
                        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-4 shadow-sm animate-in fade-in slide-in-from-bottom-2">
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="text-sm font-semibold text-slate-700">Was this analysis helpful?</h4>
                                <button
                                    onClick={() => setIsExpanded(false)}
                                    className="text-xs text-slate-400 hover:text-slate-600"
                                >
                                    Close
                                </button>
                            </div>

                            <p className="text-xs text-slate-500 mb-4">
                                Your feedback helps AdPilot learn your preferences and improve future insights.
                            </p>

                            <FeedbackButtons
                                originalOutput={outputString}
                                context={context}
                                actionType={type}
                                onFeedbackSubmit={(success) => {
                                    if (onFeedback) onFeedback(success);
                                    // Auto-close on simple likes after delay, but keep open for "Teach AI"
                                    if (success) {
                                        setTimeout(() => setIsExpanded(false), 2000);
                                    }
                                }}
                                className="justify-start"
                                scope={scope}
                                workspaceId={workspaceId}
                            />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
