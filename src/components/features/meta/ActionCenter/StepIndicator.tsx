// src/components/features/meta/ActionCenter/StepIndicator.tsx
// Visual progress indicator: Review → Select → Confirm → Apply → Done

import React from 'react';
import { Check, Loader2 } from 'lucide-react';

type Step = 'review' | 'select' | 'confirm' | 'applying' | 'done';

interface StepIndicatorProps {
    currentStep: Step;
}

const STEPS: { key: Step; label: string }[] = [
    { key: 'review', label: 'Review' },
    { key: 'select', label: 'Select' },
    { key: 'confirm', label: 'Confirm' },
    { key: 'applying', label: 'Apply' },
    { key: 'done', label: 'Done' }
];

export function StepIndicator({ currentStep }: StepIndicatorProps) {
    const currentIndex = STEPS.findIndex(s => s.key === currentStep);

    return (
        <div className="flex items-center gap-1" role="progressbar" aria-valuenow={currentIndex + 1} aria-valuemax={STEPS.length}>
            {STEPS.map((step, index) => {
                const isComplete = index < currentIndex || currentStep === 'done';
                const isActive = index === currentIndex;
                const isApplying = step.key === 'applying' && currentStep === 'applying';

                return (
                    <React.Fragment key={step.key}>
                        {/* Dot */}
                        <div
                            className={`
                                flex items-center justify-center w-6 h-6 rounded-full
                                text-xs font-bold transition-all duration-300
                                ${isComplete
                                    ? 'bg-green-500 text-white'
                                    : isActive
                                        ? 'bg-blue-500 text-white'
                                        : 'bg-slate-200 text-slate-400'
                                }
                            `}
                            aria-label={`${step.label}${isComplete ? ' (completed)' : isActive ? ' (current)' : ''}`}
                        >
                            {isComplete ? (
                                <Check className="w-3 h-3" />
                            ) : isApplying ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                                <span>{index + 1}</span>
                            )}
                        </div>

                        {/* Line (not after last) */}
                        {index < STEPS.length - 1 && (
                            <div
                                className={`
                                    w-6 h-0.5 transition-colors duration-300
                                    ${index < currentIndex || currentStep === 'done'
                                        ? 'bg-green-500'
                                        : 'bg-slate-200'
                                    }
                                `}
                            />
                        )}
                    </React.Fragment>
                );
            })}
        </div>
    );
}

export default StepIndicator;
