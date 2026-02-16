
import React from 'react';
import { Sparkles, BarChart2, AlertCircle } from 'lucide-react';

interface Props {
    onGenerate: () => void;
    isGenerating: boolean;
    error?: string | null;
}

export default function EmptyState({ onGenerate, isGenerating, error }: Props) {
    return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-slate-100 shadow-sm m-6">
            <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mb-6">
                <Sparkles className="w-8 h-8 text-indigo-600" />
            </div>

            <h2 className="text-2xl font-bold text-slate-900 mb-2">
                Unlock Creative Intelligence
            </h2>

            <p className="text-slate-500 max-w-md mb-8 leading-relaxed">
                AdPilot analyzes your creative performance history to identify winning patterns in colors, composition, and copy.
            </p>

            {error ? (
                <div className="flex items-center gap-2 p-4 bg-red-50 text-red-700 rounded-lg mb-6 max-w-md">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-sm text-left">{error}</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10 w-full max-w-2xl">
                    <FeatureItem icon={BarChart2} text="Win Rates by Color" />
                    <FeatureItem icon={BarChart2} text="Composition Trends" />
                    <FeatureItem icon={Sparkles} text="AI Recommendations" />
                </div>
            )}

            <button
                onClick={onGenerate}
                disabled={isGenerating}
                className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold shadow-lg shadow-indigo-200 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
                {isGenerating ? (
                    <>Generating...</>
                ) : (
                    <>
                        <Sparkles className="w-4 h-4" />
                        Generate Insights
                    </>
                )}
            </button>

            <p className="text-xs text-slate-400 mt-4">
                Requires at least 5 tested creatives with performance data.
            </p>
        </div>
    );
}

function FeatureItem({ icon: Icon, text }: { icon: any, text: string }) {
    return (
        <div className="flex flex-col items-center gap-2 p-4 bg-slate-50 rounded-xl">
            <Icon className="w-5 h-5 text-indigo-500" />
            <span className="text-xs font-semibold text-slate-700">{text}</span>
        </div>
    )
}
