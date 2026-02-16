// src/components/features/meta/ActionCenter/OnboardingModal.tsx
// Welcome modal for first-time Action Center users

import React from 'react';
import { useAnalytics } from '@/hooks/useAnalytics';
import { Brain, CheckCircle, MousePointer, RotateCcw, Shield } from 'lucide-react';

interface OnboardingModalProps {
    isOpen: boolean;
    onComplete: () => void;
}

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
    const { trackOnboardingComplete } = useAnalytics();

    const handleComplete = () => {
        trackOnboardingComplete();
        onComplete();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop - no click to dismiss */}
            <div className="absolute inset-0 bg-black/50 animate-in fade-in duration-300" />

            {/* Modal */}
            <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full animate-in zoom-in-95 duration-300">
                {/* Header */}
                <div className="text-center pt-8 pb-4 px-6">
                    <div className="text-4xl mb-3">👋</div>
                    <h2 className="text-2xl font-bold text-slate-900">
                        Welcome to Action Center!
                    </h2>
                    <p className="text-slate-500 mt-2">
                        Your AI-powered optimization assistant
                    </p>
                </div>

                {/* Steps */}
                <div className="px-6 py-4 space-y-3">
                    <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-xl">
                        <div className="p-2 bg-blue-100 rounded-lg">
                            <Brain className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900">1. AI analyzes your ad performance</h3>
                            <p className="text-sm text-slate-600">We look at CPA, CTR, conversions, and more</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-xl">
                        <div className="p-2 bg-purple-100 rounded-lg">
                            <CheckCircle className="w-5 h-5 text-purple-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900">2. Review recommendations</h3>
                            <p className="text-sm text-slate-600">Each suggestion explains WHY and shows confidence level</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-green-50 rounded-xl">
                        <div className="p-2 bg-green-100 rounded-lg">
                            <MousePointer className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900">3. Apply with one click</h3>
                            <p className="text-sm text-slate-600">Select multiple actions and apply together</p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-xl">
                        <div className="p-2 bg-amber-100 rounded-lg">
                            <RotateCcw className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-900">4. Undo anytime</h3>
                            <p className="text-sm text-slate-600">Changed your mind? Undo within 24 hours</p>
                        </div>
                    </div>
                </div>

                {/* Trust badge */}
                <div className="mx-6 mb-4 flex items-center gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <Shield className="w-5 h-5 text-slate-600" />
                    <span className="text-sm font-medium text-slate-700">You're always in control</span>
                </div>

                {/* CTA */}
                <div className="p-6 pt-2">
                    <button
                        onClick={handleComplete}
                        className="w-full py-3 bg-slate-900 text-white rounded-xl font-semibold text-lg hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
                    >
                        Got it, let's go!
                        <span className="text-lg">→</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default OnboardingModal;
