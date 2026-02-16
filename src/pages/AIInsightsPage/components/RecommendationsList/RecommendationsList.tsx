
import React from 'react';
import { Recommendation } from '@/types/insights';
import { Lightbulb, Layout, Type, Image as ImageIcon, Palette, ArrowRight } from 'lucide-react';

export default function RecommendationsList({ recommendations }: { recommendations: Recommendation[] }) {
    if (!recommendations || recommendations.length === 0) {
        return null; // Or empty state specific to this section
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                    <Lightbulb className="w-6 h-6 text-amber-600" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-slate-900">AI Recommendations</h3>
                    <p className="text-slate-500 text-sm">Actionable steps to improve performance</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {recommendations.map((rec, idx) => (
                    <RecommendationCard key={rec.id || idx} rec={rec} />
                ))}
            </div>
        </div>
    );
}

function RecommendationCard({ rec }: { rec: Recommendation }) {
    const icons = {
        color: Palette,
        layout: Layout,
        copy: Type,
        imagery: ImageIcon
    };

    const Icon = icons[rec.category] || Lightbulb;

    const colors = {
        color: 'bg-purple-50 text-purple-600 border-purple-100',
        layout: 'bg-blue-50 text-blue-600 border-blue-100',
        copy: 'bg-emerald-50 text-emerald-600 border-emerald-100',
        imagery: 'bg-rose-50 text-rose-600 border-rose-100',
    };

    const themeClass = colors[rec.category] || colors.layout;

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col h-full hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start mb-4">
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${themeClass}`}>
                    <Icon className="w-3 h-3" />
                    {rec.category}
                </div>
                {rec.confidence === 'high' && (
                    <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-100">
                        HIGH CONFIDENCE
                    </span>
                )}
            </div>

            <h4 className="text-lg font-bold text-slate-900 mb-2 leading-tight">
                {rec.title}
            </h4>

            <p className="text-slate-600 text-sm mb-4 flex-grow">
                {rec.reasoning}
            </p>

            <div className="mt-auto space-y-4">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <p className="text-xs font-bold text-slate-500 uppercase mb-1">Impact</p>
                    <p className="text-sm font-semibold text-slate-800">{rec.impact}</p>
                </div>

                {rec.suggestedAction && (
                    <div className="flex items-start gap-2 text-indigo-600 text-sm font-medium pt-2 border-t border-slate-100">
                        <ArrowRight className="w-4 h-4 mt-0.5" />
                        <span>{rec.suggestedAction}</span>
                    </div>
                )}
            </div>
        </div>
    );
}
