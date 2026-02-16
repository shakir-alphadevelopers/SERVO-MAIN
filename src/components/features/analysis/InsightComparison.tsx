import React, { useState } from 'react';
import { ArrowRight, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { AdPilotAnalysis } from '@/types';

interface InsightComparisonProps {
    insights: AdPilotAnalysis['strategic_grid'];
    previousInsights?: AdPilotAnalysis['strategic_grid']; // From previous analysis
}

export const InsightComparison: React.FC<InsightComparisonProps> = ({
    insights,
    previousInsights
}) => {
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    // Helper function
    function calculateSimilarity(a: string, b: string): number {
        const wordsA = new Set(a.toLowerCase().split(/\s+/));
        const wordsB = new Set(b.toLowerCase().split(/\s+/));
        const intersection = new Set([...wordsA].filter(x => wordsB.has(x)));
        const union = new Set([...wordsA, ...wordsB]);
        return intersection.size / union.size;
    }

    const getImpactScore = (impact: string) => {
        const scores: Record<string, number> = { 'High': 3, 'Medium': 2, 'Low': 1 };
        return scores[impact] || 0;
    };

    if (!previousInsights) return null;

    // Match insights by title similarity
    const matchedInsights = insights.map(current => {
        const match = previousInsights.find(prev =>
            calculateSimilarity(prev.title, current.title) > 0.4 // Lowered threshold slightly for better matching
        );

        return {
            current,
            previous: match,
            status: match ? (
                current.impact === match.impact ? 'stable' :
                    getImpactScore(current.impact) > getImpactScore(match.impact) ? 'improved' :
                        'declined'
            ) : 'new'
        };
    });

    return (
        <div className="mt-8 bg-white rounded-3xl border border-slate-100 shadow-sm p-8 animate-in fade-in slide-in-from-top-4">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h3 className="text-xl font-black text-slate-900">
                        Insight Evolution
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                        Compare with previous analysis
                    </p>
                </div>

                {/* Category Filter */}
                <div className="flex gap-2">
                    {['all', 'improved', 'declined', 'new'].map(cat => (
                        <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${selectedCategory === cat
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            {/* Comparison Grid */}
            <div className="space-y-4">
                {matchedInsights
                    .filter(m => selectedCategory === 'all' || m.status === selectedCategory)
                    .map((match, idx) => (
                        <div key={idx} className="p-4 bg-slate-50 rounded-2xl">
                            <div className="flex items-start gap-4">
                                {/* Previous */}
                                {match.previous ? (
                                    <div className="flex-1 p-3 bg-white rounded-xl border border-slate-200 opacity-60">
                                        <div className="text-[10px] uppercase font-black text-slate-400 mb-1">Previous</div>
                                        <div className="font-bold text-slate-900 mb-1 text-sm">
                                            {match.previous.title}
                                        </div>
                                        <div className="text-xs text-slate-600">
                                            Impact: {match.previous.impact}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex-1 flex items-center justify-center p-3 h-full">
                                        <span className="text-xs font-bold text-slate-300 uppercase">No Match</span>
                                    </div>
                                )}

                                {/* Arrow */}
                                <div className="flex items-center justify-center w-8 pt-6">
                                    {match.status === 'improved' && <TrendingUp className="w-5 h-5 text-emerald-500" />}
                                    {match.status === 'declined' && <TrendingDown className="w-5 h-5 text-rose-500" />}
                                    {match.status === 'stable' && <Minus className="w-5 h-5 text-slate-400" />}
                                    {match.status === 'new' && <ArrowRight className="w-5 h-5 text-indigo-500" />}
                                </div>

                                {/* Current */}
                                <div className="flex-1 p-3 bg-white rounded-xl border-2 border-indigo-100 shadow-sm relative overflow-hidden">
                                    {match.status === 'new' && (
                                        <div className="absolute top-0 right-0 px-2 py-0.5 bg-indigo-500 text-white text-[9px] font-black uppercase rounded-bl-lg">
                                            New
                                        </div>
                                    )}
                                    <div className="text-[10px] uppercase font-black text-indigo-500 mb-1">Current</div>
                                    <div className="font-bold text-slate-900 mb-1 text-sm">
                                        {match.current.title}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="text-xs text-slate-600 font-medium">
                                            Impact: {match.current.impact}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
            </div>
        </div>
    );
};
