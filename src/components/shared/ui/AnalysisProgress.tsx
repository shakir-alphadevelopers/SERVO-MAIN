// src/components/shared/ui/AnalysisProgress.tsx
// Detailed progress indicator with step-by-step visualization

import React from "react";
import { Check, Loader2, Circle } from "lucide-react";

export interface ProgressStep {
    id: string;
    labelEN: string;
    labelLV: string;
    status: "pending" | "active" | "complete" | "error";
}

interface AnalysisProgressProps {
    steps: ProgressStep[];
    currentProgress: number; // 0-100
    language?: "LV" | "ENG";
    className?: string;
}

/**
 * Multi-step progress indicator for analysis flow
 * Shows each stage of the analysis with status
 */
export const AnalysisProgress: React.FC<AnalysisProgressProps> = ({
    steps,
    currentProgress,
    language = "ENG",
    className = "",
}) => {
    const isLV = language === "LV";

    return (
        <div className={`${className}`}>
            {/* Overall Progress Bar */}
            <div className="mb-8">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-bold text-slate-600">
                        {isLV ? "Kopējais progress" : "Overall Progress"}
                    </span>
                    <span className="text-sm font-bold text-indigo-600">
                        {currentProgress}%
                    </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-indigo-600 via-purple-500 to-pink-500 transition-all duration-700 ease-out relative"
                        style={{ width: `${currentProgress}%` }}
                    >
                        {/* Shimmer effect */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                    </div>
                </div>
            </div>

            {/* Step List */}
            <div className="space-y-4">
                {steps.map((step, index) => (
                    <div
                        key={step.id}
                        className={`
              flex items-center gap-4 p-4 rounded-xl transition-all duration-300
              ${step.status === "active"
                                ? "bg-indigo-50 border border-indigo-200"
                                : step.status === "complete"
                                    ? "bg-emerald-50/50"
                                    : step.status === "error"
                                        ? "bg-rose-50 border border-rose-200"
                                        : "bg-slate-50"
                            }
            `}
                    >
                        {/* Status Icon */}
                        <div className={`
              w-10 h-10 rounded-full flex items-center justify-center shrink-0
              ${step.status === "complete"
                                ? "bg-emerald-500 text-white"
                                : step.status === "active"
                                    ? "bg-indigo-100 text-indigo-600"
                                    : step.status === "error"
                                        ? "bg-rose-100 text-rose-600"
                                        : "bg-slate-200 text-slate-400"
                            }
            `}>
                            {step.status === "complete" ? (
                                <Check className="w-5 h-5" />
                            ) : step.status === "active" ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <Circle className="w-5 h-5" />
                            )}
                        </div>

                        {/* Step Info */}
                        <div className="flex-1">
                            <span className={`
                font-bold text-sm
                ${step.status === "complete"
                                    ? "text-emerald-700"
                                    : step.status === "active"
                                        ? "text-indigo-700"
                                        : step.status === "error"
                                            ? "text-rose-700"
                                            : "text-slate-500"
                                }
              `}>
                                {isLV ? step.labelLV : step.labelEN}
                            </span>
                        </div>

                        {/* Step Number */}
                        <span className="text-xs font-bold text-slate-400">
                            {index + 1}/{steps.length}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

/**
 * Default analysis steps for CSV/data analysis
 */
export const getDefaultAnalysisSteps = (language: "LV" | "ENG" = "ENG"): ProgressStep[] => [
    {
        id: "upload",
        labelEN: "Processing uploaded files",
        labelLV: "Apstrādā augšupielādētos failus",
        status: "pending",
    },
    {
        id: "validate",
        labelEN: "Validating data structure",
        labelLV: "Validē datu struktūru",
        status: "pending",
    },
    {
        id: "analyze",
        labelEN: "AI analyzing patterns",
        labelLV: "AI analizē modeļus",
        status: "pending",
    },
    {
        id: "insights",
        labelEN: "Generating insights",
        labelLV: "Ģenerē ieskatus",
        status: "pending",
    },
    {
        id: "finalize",
        labelEN: "Preparing results",
        labelLV: "Sagatavo rezultātus",
        status: "pending",
    },
];

/**
 * Default steps for creative analysis
 */
export const getCreativeAnalysisSteps = (language: "LV" | "ENG" = "ENG"): ProgressStep[] => [
    {
        id: "process",
        labelEN: "Processing image",
        labelLV: "Apstrādā attēlu",
        status: "pending",
    },
    {
        id: "detect",
        labelEN: "Detecting creative elements",
        labelLV: "Nosaka radošos elementus",
        status: "pending",
    },
    {
        id: "score",
        labelEN: "Scoring performance pillars",
        labelLV: "Vērtē snieguma pīlārus",
        status: "pending",
    },
    {
        id: "recommend",
        labelEN: "Generating recommendations",
        labelLV: "Ģenerē ieteikumus",
        status: "pending",
    },
];

export default AnalysisProgress;
