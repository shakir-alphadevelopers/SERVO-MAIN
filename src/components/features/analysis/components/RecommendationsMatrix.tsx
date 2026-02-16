// src/components/features/analysis/components/RecommendationsMatrix.tsx
// Smart Recommendations - Eisenhower Matrix (Impact vs Effort)

import React, { useState } from 'react';
import { Target, Zap, TrendingUp, Clock, Users, DollarSign, ChevronDown, ChevronUp } from 'lucide-react';

interface Recommendation {
    id: string;
    title: string;
    category: 'growth' | 'efficiency' | 'innovation' | 'risk' | 'competitive';
    description: string;
    impact: 'high' | 'medium' | 'low';
    impactDetails: {
        revenue?: string;
        cost?: string;
        risk?: string;
        marketPosition?: string;
    };
    effort: 'high' | 'medium' | 'low';
    effortDetails: {
        timeframe: string;
        budget?: string;
        teamSize?: string;
        complexity: string;
    };
    prerequisites: string[];
    competitorStatus: string;
    estimatedROI: string;
    successMetrics: string[];
    risks: string[];
    priority: 'critical' | 'high' | 'medium' | 'low';
}

interface RecommendationsMatrixProps {
    data: {
        recommendations: Recommendation[];
        quickWins: Array<{
            recommendation: string;
            impact: string;
            effort: string;
            timeframe: string;
            expectedResult: string;
        }>;
        strategicBets: Array<{
            recommendation: string;
            impact: string;
            effort: string;
            transformativePotential: string;
            timeframe: string;
        }>;
        recommendationsSummary: string;
        sources?: string[];
    };
}

const RecommendationCard: React.FC<{ rec: Recommendation; quadrant: string }> = ({ rec, quadrant }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    const categoryColors = {
        growth: 'bg-green-100 text-green-700 border-green-300',
        efficiency: 'bg-blue-100 text-blue-700 border-blue-300',
        innovation: 'bg-purple-100 text-purple-700 border-purple-300',
        risk: 'bg-red-100 text-red-700 border-red-300',
        competitive: 'bg-amber-100 text-amber-700 border-amber-300'
    };

    const priorityColors = {
        critical: 'bg-red-500 text-white',
        high: 'bg-orange-500 text-white',
        medium: 'bg-yellow-500 text-white',
        low: 'bg-gray-500 text-white'
    };

    return (
        <div className="bg-white border-2 border-gray-200 rounded-xl p-4 hover:shadow-lg transition-all duration-200">
            <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                    <h4 className="font-bold text-gray-900 text-sm mb-1">{rec.title}</h4>
                    <div className="flex gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${categoryColors[rec.category]}`}>
                            {rec.category}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${priorityColors[rec.priority]}`}>
                            {rec.priority}
                        </span>
                    </div>
                </div>
            </div>

            <p className="text-xs text-gray-600 mb-3 line-clamp-2">{rec.description}</p>

            <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
                <div className="bg-gray-50 rounded p-2">
                    <div className="text-gray-500 mb-1">ROI</div>
                    <div className="font-bold text-gray-900">{rec.estimatedROI}</div>
                </div>
                <div className="bg-gray-50 rounded p-2">
                    <div className="text-gray-500 mb-1">Timeframe</div>
                    <div className="font-bold text-gray-900">{rec.effortDetails.timeframe}</div>
                </div>
            </div>

            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-center gap-1 py-1 text-xs font-semibold text-gray-600 hover:text-gray-900"
            >
                {isExpanded ? <><ChevronUp className="w-3 h-3" /> Less</> : <><ChevronDown className="w-3 h-3" /> More</>}
            </button>

            {isExpanded && (
                <div className="mt-3 pt-3 border-t border-gray-200 space-y-3 text-xs">
                    {/* Impact Details */}
                    <div>
                        <div className="font-semibold text-gray-700 mb-1">Impact:</div>
                        <ul className="space-y-1">
                            {rec.impactDetails.revenue && <li className="text-green-700">💰 {rec.impactDetails.revenue}</li>}
                            {rec.impactDetails.cost && <li className="text-blue-700">📉 {rec.impactDetails.cost}</li>}
                            {rec.impactDetails.risk && <li className="text-red-700">🛡️ {rec.impactDetails.risk}</li>}
                        </ul>
                    </div>

                    {/* Prerequisites */}
                    {rec.prerequisites.length > 0 && (
                        <div>
                            <div className="font-semibold text-gray-700 mb-1">Prerequisites:</div>
                            <ul className="space-y-1">
                                {rec.prerequisites.map((p, idx) => (
                                    <li key={idx} className="text-gray-600">• {p}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Success Metrics */}
                    {rec.successMetrics.length > 0 && (
                        <div>
                            <div className="font-semibold text-gray-700 mb-1">Success Metrics:</div>
                            <ul className="space-y-1">
                                {rec.successMetrics.map((m, idx) => (
                                    <li key={idx} className="text-gray-600">✓ {m}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Competitor Status */}
                    <div className="bg-indigo-50 border border-indigo-200 rounded p-2">
                        <div className="font-semibold text-indigo-900 mb-1">Competitive Context:</div>
                        <p className="text-indigo-700">{rec.competitorStatus}</p>
                    </div>
                </div>
            )}
        </div>
    );
};

export const RecommendationsMatrix: React.FC<RecommendationsMatrixProps> = ({ data }) => {
    const [categoryFilter, setCategoryFilter] = useState<'all' | 'growth' | 'efficiency' | 'innovation' | 'risk' | 'competitive'>('all');

    if (!data || data.recommendations.length === 0) {
        return <div className="text-center py-12 text-gray-500">No recommendations available</div>;
    }

    // Categorize recommendations into Eisenhower quadrants
    const quickWins = data.recommendations.filter(r => r.impact === 'high' && r.effort === 'low');
    const strategicBets = data.recommendations.filter(r => r.impact === 'high' && r.effort === 'high');
    const fillIns = data.recommendations.filter(r => r.impact === 'low' && r.effort === 'low');
    const avoid = data.recommendations.filter(r => r.impact === 'low' && r.effort === 'high');
    const moderate = data.recommendations.filter(r =>
        !quickWins.includes(r) && !strategicBets.includes(r) && !fillIns.includes(r) && !avoid.includes(r)
    );

    const filteredRecs = categoryFilter === 'all'
        ? data.recommendations
        : data.recommendations.filter(r => r.category === categoryFilter);

    return (
        <div className="space-y-8">
            {/* Summary */}
            <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <Target className="w-6 h-6 text-green-600" />
                    Strategic Recommendations
                </h2>
                <p className="text-gray-700 leading-relaxed">{data.recommendationsSummary}</p>
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 flex-wrap">
                {['all', 'growth', 'efficiency', 'innovation', 'risk', 'competitive'].map(cat => (
                    <button
                        key={cat}
                        onClick={() => setCategoryFilter(cat as any)}
                        className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${categoryFilter === cat
                                ? 'bg-indigo-600 text-white'
                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                    >
                        {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </button>
                ))}
            </div>

            {/* Eisenhower Matrix */}
            <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Impact vs Effort Matrix</h3>
                <div className="grid grid-cols-2 gap-6">
                    {/* Top-Right: Quick Wins (High Impact, Low Effort) */}
                    <div className="bg-green-50 border-2 border-green-300 rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Zap className="w-5 h-5 text-green-600" />
                            <h4 className="font-bold text-green-900">Quick Wins</h4>
                            <span className="ml-auto px-2 py-1 bg-green-200 text-green-800 rounded-full text-xs font-bold">
                                High Impact, Low Effort
                            </span>
                        </div>
                        <div className="space-y-3">
                            {quickWins.length > 0 ? (
                                quickWins.map(rec => <RecommendationCard key={rec.id} rec={rec} quadrant="quick-wins" />)
                            ) : (
                                <p className="text-sm text-green-700">No quick wins identified</p>
                            )}
                        </div>
                    </div>

                    {/* Top-Left: Strategic Bets (High Impact, High Effort) */}
                    <div className="bg-blue-50 border-2 border-blue-300 rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingUp className="w-5 h-5 text-blue-600" />
                            <h4 className="font-bold text-blue-900">Strategic Bets</h4>
                            <span className="ml-auto px-2 py-1 bg-blue-200 text-blue-800 rounded-full text-xs font-bold">
                                High Impact, High Effort
                            </span>
                        </div>
                        <div className="space-y-3">
                            {strategicBets.length > 0 ? (
                                strategicBets.map(rec => <RecommendationCard key={rec.id} rec={rec} quadrant="strategic" />)
                            ) : (
                                <p className="text-sm text-blue-700">No strategic bets identified</p>
                            )}
                        </div>
                    </div>

                    {/* Bottom-Right: Fill-ins (Low Impact, Low Effort) */}
                    <div className="bg-yellow-50 border-2 border-yellow-300 rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Clock className="w-5 h-5 text-yellow-600" />
                            <h4 className="font-bold text-yellow-900">Fill-ins</h4>
                            <span className="ml-auto px-2 py-1 bg-yellow-200 text-yellow-800 rounded-full text-xs font-bold">
                                Low Impact, Low Effort
                            </span>
                        </div>
                        <div className="space-y-3">
                            {fillIns.length > 0 ? (
                                fillIns.map(rec => <RecommendationCard key={rec.id} rec={rec} quadrant="fill-ins" />)
                            ) : (
                                <p className="text-sm text-yellow-700">No fill-ins identified</p>
                            )}
                        </div>
                    </div>

                    {/* Bottom-Left: Avoid (Low Impact, High Effort) */}
                    <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Users className="w-5 h-5 text-red-600" />
                            <h4 className="font-bold text-red-900">Avoid / Deprioritize</h4>
                            <span className="ml-auto px-2 py-1 bg-red-200 text-red-800 rounded-full text-xs font-bold">
                                Low Impact, High Effort
                            </span>
                        </div>
                        <div className="space-y-3">
                            {avoid.length > 0 ? (
                                avoid.map(rec => <RecommendationCard key={rec.id} rec={rec} quadrant="avoid" />)
                            ) : (
                                <p className="text-sm text-red-700">No items to avoid</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Highlighted Quick Wins */}
            {data.quickWins.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-green-600" />
                        Immediate Action Items
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.quickWins.map((qw, idx) => (
                            <div key={idx} className="bg-green-50 border border-green-200 rounded-xl p-4">
                                <h4 className="font-bold text-green-900 mb-2">{qw.recommendation}</h4>
                                <div className="text-sm text-green-800 mb-2">
                                    <span className="font-semibold">Impact:</span> {qw.impact}
                                </div>
                                <div className="bg-white border border-green-300 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-green-700 mb-1">Expected Result:</div>
                                    <p className="text-sm text-gray-700">{qw.expectedResult}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Strategic Bets Highlight */}
            {data.strategicBets.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-blue-600" />
                        Long-term Strategic Bets
                    </h3>
                    <div className="space-y-4">
                        {data.strategicBets.map((sb, idx) => (
                            <div key={idx} className="bg-blue-50 border border-blue-200 rounded-xl p-5">
                                <h4 className="font-bold text-blue-900 mb-2">{sb.recommendation}</h4>
                                <p className="text-sm text-blue-800 mb-3">{sb.transformativePotential}</p>
                                <div className="flex gap-4 text-xs text-blue-700">
                                    <div><span className="font-semibold">Impact:</span> {sb.impact}</div>
                                    <div><span className="font-semibold">Effort:</span> {sb.effort}</div>
                                    <div><span className="font-semibold">Timeframe:</span> {sb.timeframe}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RecommendationsMatrix;
