import React from 'react';
import { motion } from 'framer-motion';

interface AuditScoreSectionProps {
    score: number;
    verdict: string;
    summary?: string;
    isAnalyzing?: boolean;
}

export const AuditScoreSection: React.FC<AuditScoreSectionProps> = ({
    score,
    verdict,
    summary,
    isAnalyzing = false
}) => {

    // Determine color based on score
    const getScoreColor = (s: number) => {
        if (s >= 80) return 'text-indigo-600 border-indigo-600';
        if (s >= 60) return 'text-amber-500 border-amber-500';
        return 'text-red-500 border-red-500';
    };

    const getRingColor = (s: number) => {
        if (s >= 80) return 'stroke-indigo-600';
        if (s >= 60) return 'stroke-amber-500';
        return 'stroke-red-500';
    };

    // Safe score for display
    const displayScore = Math.round(Math.max(0, Math.min(100, score || 0)));
    const circumference = 2 * Math.PI * 45; // radius 45, viewbox 100
    const strokeDashoffset = circumference - (displayScore / 100) * circumference;

    return (
        <div className="bg-white rounded-[2rem] p-8 md:p-10 shadow-sm border border-slate-100 flex flex-col md:flex-row gap-10 items-center">

            {/* Score Circle */}
            <div className="relative shrink-0 w-48 h-48 flex items-center justify-center">
                {/* Background Ring */}
                <svg className="w-full h-full transform -rotate-90">
                    <circle
                        cx="50%"
                        cy="50%"
                        r="45%"
                        fill="none"
                        stroke="#f1f5f9"
                        strokeWidth="8"
                    />
                    {/* Progress Ring */}
                    {!isAnalyzing && (
                        <motion.circle
                            initial={{ strokeDashoffset: circumference }}
                            animate={{ strokeDashoffset }}
                            transition={{ duration: 1.5, ease: "easeOut" }}
                            cx="50%"
                            cy="50%"
                            r="45%"
                            fill="none"
                            className={getRingColor(displayScore)}
                            strokeWidth="8"
                            strokeDasharray={circumference}
                            strokeLinecap="round"
                        />
                    )}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    {isAnalyzing ? (
                        <div className="animate-pulse flex flex-col items-center">
                            <div className="h-10 w-16 bg-slate-200 rounded mb-2"></div>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Analyzing</span>
                        </div>
                    ) : (
                        <>
                            <motion.span
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.5 }}
                                className={`text-6xl font-black ${getScoreColor(displayScore).split(' ')[0]}`}
                            >
                                {displayScore}
                            </motion.span>
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest mt-1">
                                Integrated Score
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* Verdict & Summary */}
            <div className="flex-1 text-center md:text-left">
                <div className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 text-[10px] uppercase font-black tracking-widest rounded-lg mb-4">
                    Integrated Audit Verdict
                </div>

                {isAnalyzing ? (
                    <div className="space-y-3 animate-pulse">
                        <div className="h-8 bg-slate-200 rounded-lg w-3/4"></div>
                        <div className="h-4 bg-slate-100 rounded w-full"></div>
                        <div className="h-4 bg-slate-100 rounded w-5/6"></div>
                    </div>
                ) : (
                    <>
                        <h2 className="text-2xl md:text-3xl font-black text-slate-900 mb-4 leading-tight">
                            {verdict || "Analysis Complete"}
                        </h2>
                        <p className="text-slate-600 font-medium leading-relaxed max-w-2xl">
                            {summary || "Your audit is ready. Review the detailed insights below to optimize your ad performance."}
                        </p>
                    </>
                )}
            </div>

            {/* Sub-scores (Visual Only for now) */}
            <div className="w-full md:w-64 space-y-4 hidden lg:block">
                {[
                    { label: 'Performance', val: displayScore },
                    { label: 'Delivery Efficiency', val: Math.min(100, Math.round(displayScore * 1.1)) },
                    { label: 'Creative Quality', val: Math.min(100, Math.round(displayScore * 0.9)) },
                    { label: 'Structure', val: Math.min(100, Math.round(displayScore * 1.05)) }
                ].map((item, i) => (
                    <div key={i}>
                        <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                            <span>{item.label}</span>
                            <span>{isAnalyzing ? '...' : `${item.val}%`}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            {!isAnalyzing && (
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${item.val}%` }}
                                    transition={{ delay: 0.8 + (i * 0.1), duration: 1 }}
                                    className={`h-full rounded-full ${item.label === 'Performance' ? 'bg-indigo-500' :
                                        item.label === 'Delivery Efficiency' ? 'bg-emerald-500' :
                                            item.label === 'Creative Quality' ? 'bg-amber-500' : 'bg-slate-400'
                                        }`}
                                />
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
