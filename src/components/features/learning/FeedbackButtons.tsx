import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Send, X, Sparkles } from 'lucide-react';
import { submitCorrection, submitPositiveFeedback, MemoryScope } from '@/services/core/learningService';

interface FeedbackButtonsProps {
    originalOutput: string;
    context: string;
    actionType: string;
    /** Optional quality score (0-100) for weighted learning */
    qualityScore?: number;
    onFeedbackSubmit?: (success: boolean) => void;
    className?: string;
    correctionLabel?: string;
    scope?: MemoryScope;
    workspaceId?: string;
}

/**
 * Calculate learning weight based on quality score
 * Higher scores = more confident learning
 */
function calculateLearningWeight(score?: number): 'low' | 'medium' | 'high' | 'critical' {
    if (!score) return 'medium';
    if (score >= 95) return 'critical';  // Exceptional - learn strongly
    if (score >= 85) return 'high';       // Very good
    if (score >= 70) return 'medium';     // Good enough
    return 'low';                          // Weak signal
}

export const FeedbackButtons: React.FC<FeedbackButtonsProps> = ({
    originalOutput,
    context,
    actionType,
    qualityScore,
    onFeedbackSubmit,
    className = '',
    correctionLabel = "How can I improve?",
    scope = 'user',
    workspaceId
}) => {
    const [status, setStatus] = useState<'neutral' | 'success' | 'failure'>('neutral');
    const [isEditing, setIsEditing] = useState(false);
    const [correction, setCorrection] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    const learningWeight = calculateLearningWeight(qualityScore);

    const handleThumbsUp = async () => {
        setStatus('success');
        setIsSubmitting(true);

        try {
            await submitPositiveFeedback({
                originalOutput,
                context: `${context}`, // Score is calculated in backend now if needed, or pass separately
                actionType,
                scope,
                workspaceId
            });

            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);

            if (onFeedbackSubmit) onFeedbackSubmit(true);
        } catch (error) {
            console.error('Failed to submit positive feedback', error);
            // Still show success to user - feedback queued offline
            setShowSuccess(true);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleThumbsDown = () => {
        setStatus('failure');
        setIsEditing(true);
    };

    const handleSubmitCorrection = async () => {
        setIsSubmitting(true);
        try {
            await submitCorrection({
                originalOutput,
                correction,
                context: `${context}`,
                actionType,
                scope,
                workspaceId
            });

            setIsEditing(false);
            setCorrection('');
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 3000);

            if (onFeedbackSubmit) onFeedbackSubmit(false);
        } catch (error) {
            console.error('Failed to submit correction', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCancel = () => {
        setIsEditing(false);
        if (status === 'failure' && !correction) {
            setStatus('neutral');
        }
    };

    // Success animation
    if (showSuccess) {
        return (
            <div className={`flex items-center gap-2 ${className}`}>
                <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-xl animate-in fade-in zoom-in">
                    <Sparkles size={16} className="text-emerald-500" />
                    <span className="text-sm font-medium text-emerald-700">
                        AI has learned! 🧠
                    </span>
                </div>
            </div>
        );
    }

    if (isEditing) {
        return (
            <div className={`bg-slate-50 border border-slate-200 rounded-xl p-4 mt-3 shadow-sm ${className}`}>
                <div className="flex justify-between items-center mb-3">
                    <span className="text-sm font-bold text-slate-700">{correctionLabel}</span>
                    <button onClick={handleCancel} className="text-slate-400 hover:text-slate-600 transition-colors">
                        <X size={16} />
                    </button>
                </div>
                <textarea
                    value={correction}
                    onChange={(e) => setCorrection(e.target.value)}
                    className="w-full p-3 text-sm text-slate-900 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white mb-3 placeholder:text-slate-400 resize-none"
                    placeholder="E.g., 'Use lighter colors' or 'The text is too long'..."
                    rows={3}
                    autoFocus
                />
                <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500 font-medium">
                        {learningWeight === 'critical' && '⭐ This feedback is critical'}
                        {learningWeight === 'high' && '📈 High quality signal'}
                    </span>
                    <button
                        onClick={handleSubmitCorrection}
                        disabled={isSubmitting || !correction.trim()}
                        className={`flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-all shadow-sm ${isSubmitting || !correction.trim() ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-md'
                            }`}
                    >
                        {isSubmitting ? 'Sending...' : 'Teach AI'} <Send size={12} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex items-center gap-2 ${className}`}>
            <button
                onClick={handleThumbsUp}
                disabled={status !== 'neutral' || isSubmitting}
                className={`p-2 rounded-lg transition-all ${status === 'success'
                    ? 'text-emerald-600 bg-emerald-50 border border-emerald-100'
                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 border border-transparent hover:border-emerald-100'
                    } ${isSubmitting ? 'opacity-50' : ''}`}
                title="Good result"
            >
                <ThumbsUp size={18} className={status === 'success' ? 'fill-current' : ''} />
            </button>

            <button
                onClick={handleThumbsDown}
                disabled={status !== 'neutral'}
                className={`p-2 rounded-lg transition-all ${status === 'failure'
                    ? 'text-rose-500 bg-rose-50 border border-rose-100'
                    : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-100'
                    }`}
                title="Needs improvement"
            >
                <ThumbsDown size={18} className={status === 'failure' ? 'fill-current' : ''} />
            </button>

            {status === 'success' && !showSuccess && (
                <span className="text-xs font-bold text-emerald-600 animate-in fade-in slide-in-from-left-2 pl-1">
                    Thanks!
                </span>
            )}
        </div>
    );
};
