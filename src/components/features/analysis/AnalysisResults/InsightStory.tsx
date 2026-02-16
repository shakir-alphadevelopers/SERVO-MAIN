import React, { useEffect, useRef } from 'react';
import { ParallaxProvider, Parallax } from 'react-scroll-parallax';
import { useInView } from 'react-intersection-observer';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface InsightStoryProps {
    insights: Array<{
        title: string;
        description: string;
        metric: string;
        value: string;
        chart?: React.ReactNode;
        recommendation: string;
    }>;
}

// Scroll-based Insight Journey
export const InsightStory: React.FC<InsightStoryProps> = ({ insights }) => {
    return (
        <ParallaxProvider>
            <div className="relative">
                {/* Progress Indicator */}
                <div className="fixed left-8 top-1/2 -translate-y-1/2 z-50">
                    <div className="flex flex-col gap-4">
                        {insights.map((_, index) => (
                            <div
                                key={index}
                                className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300"
                            />
                        ))}
                    </div>
                </div>

                {/* Story Sections */}
                {insights.map((insight, index) => (
                    <StorySection
                        key={index}
                        insight={insight}
                        index={index}
                        total={insights.length}
                    />
                ))}
            </div>
        </ParallaxProvider>
    );
};

// Individual Story Section
const StorySection: React.FC<{
    insight: any;
    index: number;
    total: number;
}> = ({ insight, index, total }) => {
    const { ref, inView } = useInView({
        threshold: 0.5,
        triggerOnce: false
    });

    const sectionRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!sectionRef.current) return;

        gsap.fromTo(
            sectionRef.current,
            { opacity: 0, y: 100 },
            {
                opacity: 1,
                y: 0,
                duration: 1,
                scrollTrigger: {
                    trigger: sectionRef.current,
                    start: 'top 80%',
                    end: 'top 20%',
                    scrub: 1
                }
            }
        );
    }, []);

    return (
        <div
            ref={ref}
            className="min-h-screen flex items-center justify-center relative"
        >
            <div
                ref={sectionRef}
                className="max-w-4xl mx-auto px-8"
            >
                {/* Step Number */}
                <Parallax speed={-10}>
                    <div className="text-8xl font-black text-slate-100 mb-8">
                        {String(index + 1).padStart(2, '0')}
                    </div>
                </Parallax>

                {/* Content */}
                <motion.div
                    initial={{ opacity: 0, x: -50 }}
                    animate={inView ? { opacity: 1, x: 0 } : {}}
                    transition={{ duration: 0.8, delay: 0.2 }}
                    className="liquid-glass p-12 rounded-3xl"
                >
                    {/* Title */}
                    <h2 className="text-4xl font-black text-slate-900 mb-6">
                        {insight.title}
                    </h2>

                    {/* Description */}
                    <p className="text-xl text-slate-700 mb-8 leading-relaxed">
                        {insight.description}
                    </p>

                    {/* Metric Highlight */}
                    <div className="gradient-glass p-6 rounded-2xl mb-8">
                        <div className="flex items-center justify-between">
                            <span className="text-white/80 font-bold">{insight.metric}</span>
                            <span className="text-4xl font-black text-white">{insight.value}</span>
                        </div>
                    </div>

                    {/* Chart */}
                    {insight.chart && (
                        <Parallax speed={5}>
                            <div className="mb-8">
                                {insight.chart}
                            </div>
                        </Parallax>
                    )}

                    {/* Recommendation */}
                    <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center flex-shrink-0">
                                <span className="text-2xl">💡</span>
                            </div>
                            <div>
                                <h4 className="font-black text-emerald-900 mb-2">Recommendation</h4>
                                <p className="text-emerald-800">{insight.recommendation}</p>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Navigation Hint */}
                {index < total - 1 && (
                    <Parallax speed={-5}>
                        <div className="text-center mt-12 animate-bounce">
                            <div className="text-slate-400">
                                <svg className="w-8 h-8 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                                </svg>
                                <p className="text-sm font-bold mt-2">Scroll to continue</p>
                            </div>
                        </div>
                    </Parallax>
                )}
            </div>
        </div>
    );
};

// Smooth Scroll Container
export const SmoothScrollContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Smooth scroll implementation would go here
        // Using native CSS for now
        if (containerRef.current) {
            containerRef.current.style.scrollBehavior = 'smooth';
        }
    }, []);

    return (
        <div ref={containerRef} className="overflow-y-auto h-full">
            {children}
        </div>
    );
};
