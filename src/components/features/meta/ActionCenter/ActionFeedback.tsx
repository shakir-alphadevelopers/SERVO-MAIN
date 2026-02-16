// src/components/features/meta/ActionCenter/ActionFeedback.tsx
import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, MessageSquare } from 'lucide-react';
// import { analytics, ACTION_CENTER_EVENTS } from '@/lib/analytics'; // Assuming this exists, otherwise we mock or comment out

interface ActionFeedbackProps {
    actionId: string;
    actionType: string;
    onFeedback?: (actionId: string, rating: 'positive' | 'negative', comment?: string) => void;
}

export function ActionFeedback({ actionId, actionType, onFeedback }: ActionFeedbackProps) {
    const [rating, setRating] = useState<'positive' | 'negative' | null>(null);
    const [showComment, setShowComment] = useState(false);
    const [comment, setComment] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const handleRating = (newRating: 'positive' | 'negative') => {
        setRating(newRating);

        // Track immediately
        /*
        analytics.track(ACTION_CENTER_EVENTS.FEEDBACK_SUBMITTED, {
            actionId,
            actionType,
            rating: newRating,
            hasComment: false
        });
        */
        console.log('Feedback tracked:', { actionId, actionType, rating: newRating });

        if (newRating === 'negative') {
            setShowComment(true);
        } else {
            if (onFeedback) onFeedback(actionId, newRating);
            setSubmitted(true);
        }
    };

    const handleSubmitComment = () => {
        /*
        analytics.track(ACTION_CENTER_EVENTS.FEEDBACK_SUBMITTED, {
            actionId,
            actionType,
            rating,
            hasComment: true,
            commentLength: comment.length
        });
        */
        console.log('Feedback comment tracked:', { actionId, comment });

        if (onFeedback) onFeedback(actionId, rating!, comment);
        setSubmitted(true);
        setShowComment(false);
    };

    if (submitted) {
        return (
            <div className="flex items-center gap-2 text-xs text-green-600 animate-in fade-in duration-300">
                <span>✓ Thanks for your feedback!</span>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400">Was this helpful?</span>
                <button
                    onClick={() => handleRating('positive')}
                    className={`p-1.5 rounded-md transition-colors ${rating === 'positive'
                            ? 'bg-green-100 text-green-600'
                            : 'hover:bg-slate-100 text-slate-400'
                        }`}
                    title="Helpful"
                >
                    <ThumbsUp className="w-3.5 h-3.5" />
                </button>
                <button
                    onClick={() => handleRating('negative')}
                    className={`p-1.5 rounded-md transition-colors ${rating === 'negative'
                            ? 'bg-red-100 text-red-600'
                            : 'hover:bg-slate-100 text-slate-400'
                        }`}
                    title="Not Helpful"
                >
                    <ThumbsDown className="w-3.5 h-3.5" />
                </button>
            </div>

            {showComment && (
                <div className="flex flex-col gap-2 mt-2 p-3 bg-slate-50 rounded-lg animate-in slide-in-from-top-2 duration-200">
                    <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="What could be improved? (optional)"
                        className="w-full p-2 text-xs border border-slate-200 rounded-md resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-white"
                        rows={2}
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            onClick={() => setShowComment(false)}
                            className="px-3 py-1 text-xs text-slate-500 hover:text-slate-700 font-medium"
                        >
                            Skip
                        </button>
                        <button
                            onClick={handleSubmitComment}
                            className="px-3 py-1 text-xs bg-slate-900 text-white rounded-md hover:bg-slate-700 font-medium transition-colors"
                        >
                            Submit
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
