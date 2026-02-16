// src/components/features/meta/ActionCenter/SuccessAnimation.tsx
// Checkmark burst animation on successful apply

import React, { useEffect } from 'react';

interface SuccessAnimationProps {
    isVisible: boolean;
    onComplete: () => void;
}

export function SuccessAnimation({ isVisible, onComplete }: SuccessAnimationProps) {
    useEffect(() => {
        if (isVisible) {
            const timer = setTimeout(onComplete, 1000);
            return () => clearTimeout(timer);
        }
    }, [isVisible, onComplete]);

    // Respect reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
            <div className="relative">
                {/* Main checkmark circle */}
                <svg
                    viewBox="0 0 100 100"
                    className="w-24 h-24"
                    style={{
                        animation: prefersReducedMotion ? 'none' : 'circle-pop 0.4s ease-out forwards'
                    }}
                >
                    <circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="#22c55e"
                        opacity={prefersReducedMotion ? 1 : 0}
                        style={{
                            animation: prefersReducedMotion ? 'none' : 'circle-fade 0.4s ease-out forwards'
                        }}
                    />
                    <path
                        d="M30 50 L45 65 L70 35"
                        stroke="white"
                        strokeWidth="6"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeDasharray="50"
                        strokeDashoffset={prefersReducedMotion ? 0 : 50}
                        style={{
                            animation: prefersReducedMotion ? 'none' : 'check-draw 0.3s ease-out 0.2s forwards'
                        }}
                    />
                </svg>

                {/* Particle burst */}
                {!prefersReducedMotion && (
                    <div className="absolute inset-0">
                        {[...Array(8)].map((_, i) => (
                            <div
                                key={i}
                                className="absolute w-2 h-2 bg-green-400 rounded-full"
                                style={{
                                    left: '50%',
                                    top: '50%',
                                    '--angle': `${i * 45}deg`,
                                    animation: 'particle-burst 0.5s ease-out 0.3s forwards'
                                } as React.CSSProperties}
                            />
                        ))}
                    </div>
                )}
            </div>

            <style>{`
                @keyframes circle-pop {
                    0% { transform: scale(0); }
                    50% { transform: scale(1.2); }
                    100% { transform: scale(1); }
                }
                
                @keyframes circle-fade {
                    0% { opacity: 0; }
                    100% { opacity: 1; }
                }
                
                @keyframes check-draw {
                    100% { stroke-dashoffset: 0; }
                }
                
                @keyframes particle-burst {
                    0% {
                        transform: translate(-50%, -50%) rotate(var(--angle)) translateY(0);
                        opacity: 1;
                    }
                    100% {
                        transform: translate(-50%, -50%) rotate(var(--angle)) translateY(-60px);
                        opacity: 0;
                    }
                }
            `}</style>
        </div>
    );
}

export default SuccessAnimation;
