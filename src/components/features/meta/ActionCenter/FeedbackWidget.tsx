// src/components/features/meta/ActionCenter/FeedbackWidget.tsx
// Feedback icons after successful apply

import React, { useState } from 'react';
import { useAnalytics } from '@/hooks/useAnalytics';

type FeedbackRating = 'negative' | 'neutral' | 'positive';

interface FeedbackWidgetProps {
    snapshotId: string;
    actionIds: string[];
    onSubmit: (rating: FeedbackRating) => Promise<void>;
}

export function FeedbackWidget({ snapshotId, actionIds, onSubmit }: FeedbackWidgetProps) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const { trackFeedback } = useAnalytics();

    const handleFeedback = async (rating: FeedbackRating) => {
        if (isSubmitting || submitted) return;

        setIsSubmitting(true);
        try {
            await onSubmit(rating);
            trackFeedback(rating, snapshotId);
            setSubmitted(true);
        } catch (e) {
            console.error('Failed to submit feedback:', e);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="text-center py-2">
                <span className="text-sm text-slate-600">
                    Thanks for your feedback! 🙏
                </span>
            </div>
        );
    }

    return (
        <div className="py-2">
            <p className="text-sm text-slate-600 mb-2">How was this recommendation?</p>
            <div className="flex items-center justify-center gap-2">
                <button
                    onClick={() => handleFeedback('negative')}
                    disabled={isSubmitting}
                    className={`
                        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
                        border transition-all
                        ${isSubmitting
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-red-50 hover:border-red-200'
                        }
                        border-slate-200 text-slate-600
                    `}
                    aria-label="Not helpful"
                >
                    <span className="text-base">😞</span>
                    <span className="hidden sm:inline">Not helpful</span>
                </button>

                <button
                    onClick={() => handleFeedback('neutral')}
                    disabled={isSubmitting}
                    className={`
                        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
                        border transition-all
                        ${isSubmitting
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-yellow-50 hover:border-yellow-200'
                        }
                        border-slate-200 text-slate-600
                    `}
                    aria-label="Okay"
                >
                    <span className="text-base">😐</span>
                    <span className="hidden sm:inline">Okay</span>
                </button>

                <button
                    onClick={() => handleFeedback('positive')}
                    disabled={isSubmitting}
                    className={`
                        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
                        border transition-all
                        ${isSubmitting
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:bg-green-50 hover:border-green-200'
                        }
                        border-slate-200 text-slate-600
                    `}
                    aria-label="Helpful"
                >
                    <span className="text-base">😃</span>
                    <span className="hidden sm:inline">Helpful</span>
                </button>
            </div>
        </div>
    );
}

export default FeedbackWidget;
