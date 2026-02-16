// src/components/features/analysis/components/CompetitiveLandscape.tsx
// Competitive Intelligence Dashboard

import React, { useState } from 'react';
import { TrendingUp, AlertTriangle, Target, Shield, Zap, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';

interface Competitor {
    name: string;
    marketShare: string;
    recentNews: string[];
    keyDifferentiators: string[];
    strategicMoves: string[];
    strengths: string[];
    weaknesses: string[];
    fundingStatus: string;
    threatLevel: 'high' | 'medium' | 'low';
    techStack?: string;
}

interface CompetitiveGap {
    area: string;
    description: string;
    opportunity: string;
}

interface OpportunityArea {
    segment: string;
    marketSize: string;
    competitionLevel: 'low' | 'medium' | 'high';
    entryBarriers: string;
    recommendation: string;
}

interface EmergingThreat {
    threat: string;
    severity: 'high' | 'medium' | 'low';
    timeframe: string;
    mitigation: string;
}

interface CompetitiveLandscapeProps {
    data: {
        competitors: Competitor[];
        competitiveGaps: CompetitiveGap[];
        opportunityAreas: OpportunityArea[];
        emergingThreats: EmergingThreat[];
        competitiveSummary: string;
        sources?: string[];
    };
}

const ThreatBadge: React.FC<{ level: 'high' | 'medium' | 'low' }> = ({ level }) => {
    const config = {
        high: { color: 'bg-red-500/10 text-red-600 border-red-500/30', icon: '🔴', label: 'High Threat' },
        medium: { color: 'bg-amber-500/10 text-amber-600 border-amber-500/30', icon: '🟡', label: 'Medium Threat' },
        low: { color: 'bg-green-500/10 text-green-600 border-green-500/30', icon: '🟢', label: 'Low Threat' }
    };

    const { color, icon, label } = config[level];

    return (
        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${color}`}>
            <span>{icon}</span>
            <span>{label}</span>
        </div>
    );
};

const CompetitorCard: React.FC<{ competitor: Competitor }> = ({ competitor }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-lg transition-all duration-300">
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-900">{competitor.name}</h3>
                    <p className="text-sm text-gray-500 mt-1">Market Share: {competitor.marketShare}</p>
                </div>
                <ThreatBadge level={competitor.threatLevel} />
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                    <div className="text-xs text-gray-500 mb-1">Funding</div>
                    <div className="text-sm font-bold text-gray-900">{competitor.fundingStatus}</div>
                </div>
                {competitor.techStack && (
                    <div className="bg-gray-50 rounded-lg p-3">
                        <div className="text-xs text-gray-500 mb-1">Tech Stack</div>
                        <div className="text-sm font-bold text-gray-900 truncate">{competitor.techStack}</div>
                    </div>
                )}
            </div>

            {/* Key Differentiators */}
            {competitor.keyDifferentiators.length > 0 && (
                <div className="mb-4">
                    <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1">
                        <Zap className="w-3 h-3" />
                        Key Differentiators
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {competitor.keyDifferentiators.slice(0, 3).map((diff, idx) => (
                            <span key={idx} className="px-2 py-1 bg-indigo-50 text-indigo-700 text-xs rounded-md border border-indigo-200">
                                {diff}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Expand/Collapse Button */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-center gap-2 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition-colors"
            >
                {isExpanded ? (
                    <>
                        <span>Show Less</span>
                        <ChevronUp className="w-4 h-4" />
                    </>
                ) : (
                    <>
                        <span>Show More</span>
                        <ChevronDown className="w-4 h-4" />
                    </>
                )}
            </button>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="mt-4 pt-4 border-t border-gray-200 space-y-4 animate-in slide-in-from-top-2">
                    {/* Strengths */}
                    {competitor.strengths.length > 0 && (
                        <div>
                            <div className="text-xs font-semibold text-green-600 mb-2 flex items-center gap-1">
                                <Shield className="w-3 h-3" />
                                Strengths
                            </div>
                            <ul className="space-y-1">
                                {competitor.strengths.map((strength, idx) => (
                                    <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                                        <span className="text-green-500 mt-0.5">✓</span>
                                        <span>{strength}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Weaknesses */}
                    {competitor.weaknesses.length > 0 && (
                        <div>
                            <div className="text-xs font-semibold text-red-600 mb-2 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Weaknesses
                            </div>
                            <ul className="space-y-1">
                                {competitor.weaknesses.map((weakness, idx) => (
                                    <li key={idx} className="text-sm text-gray-700 flex items-start gap-2">
                                        <span className="text-red-500 mt-0.5">✗</span>
                                        <span>{weakness}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Recent News */}
                    {competitor.recentNews.length > 0 && (
                        <div>
                            <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1">
                                <TrendingUp className="w-3 h-3" />
                                Recent News
                            </div>
                            <ul className="space-y-1">
                                {competitor.recentNews.map((news, idx) => (
                                    <li key={idx} className="text-sm text-gray-600">• {news}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Strategic Moves */}
                    {competitor.strategicMoves.length > 0 && (
                        <div>
                            <div className="text-xs font-semibold text-gray-600 mb-2 flex items-center gap-1">
                                <Target className="w-3 h-3" />
                                Strategic Moves
                            </div>
                            <ul className="space-y-1">
                                {competitor.strategicMoves.map((move, idx) => (
                                    <li key={idx} className="text-sm text-gray-600">• {move}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export const CompetitiveLandscape: React.FC<CompetitiveLandscapeProps> = ({ data }) => {
    if (!data || data.competitors.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500">
                <p>No competitor data available</p>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* Summary */}
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3">Competitive Landscape</h2>
                <p className="text-gray-700 leading-relaxed">{data.competitiveSummary}</p>
            </div>

            {/* Competitors Grid */}
            <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Top Competitors</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {data.competitors.map((competitor, idx) => (
                        <CompetitorCard key={idx} competitor={competitor} />
                    ))}
                </div>
            </div>

            {/* Competitive Gaps */}
            {data.competitiveGaps.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Target className="w-5 h-5 text-green-600" />
                        Competitive Gaps (Opportunities)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.competitiveGaps.map((gap, idx) => (
                            <div key={idx} className="bg-green-50 border border-green-200 rounded-xl p-5">
                                <h4 className="font-bold text-green-900 mb-2">{gap.area}</h4>
                                <p className="text-sm text-green-800 mb-3">{gap.description}</p>
                                <div className="bg-white border border-green-300 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-green-700 mb-1">Opportunity</div>
                                    <p className="text-sm text-gray-700">{gap.opportunity}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Opportunity Areas */}
            {data.opportunityAreas.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-amber-600" />
                        Market Opportunities
                    </h3>
                    <div className="space-y-4">
                        {data.opportunityAreas.map((opp, idx) => (
                            <div key={idx} className="bg-white border border-gray-200 rounded-xl p-5">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <h4 className="font-bold text-gray-900">{opp.segment}</h4>
                                        <p className="text-sm text-gray-500 mt-1">Market Size: {opp.marketSize}</p>
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${opp.competitionLevel === 'low' ? 'bg-green-100 text-green-700' :
                                            opp.competitionLevel === 'medium' ? 'bg-amber-100 text-amber-700' :
                                                'bg-red-100 text-red-700'
                                        }`}>
                                        {opp.competitionLevel.toUpperCase()} Competition
                                    </span>
                                </div>
                                <p className="text-sm text-gray-600 mb-3">Entry Barriers: {opp.entryBarriers}</p>
                                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                                    <div className="text-xs font-semibold text-indigo-700 mb-1">Recommendation</div>
                                    <p className="text-sm text-gray-700">{opp.recommendation}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Emerging Threats */}
            {data.emergingThreats.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-red-600" />
                        Emerging Threats
                    </h3>
                    <div className="space-y-3">
                        {data.emergingThreats.map((threat, idx) => (
                            <div key={idx} className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-4">
                                <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${threat.severity === 'high' ? 'bg-red-500' :
                                        threat.severity === 'medium' ? 'bg-amber-500' :
                                            'bg-yellow-500'
                                    }`}>
                                    <AlertTriangle className="w-5 h-5 text-white" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-bold text-red-900">{threat.threat}</h4>
                                        <span className="text-xs text-red-600">({threat.timeframe})</span>
                                    </div>
                                    <p className="text-sm text-red-800 mb-2">Severity: {threat.severity.toUpperCase()}</p>
                                    <div className="bg-white border border-red-300 rounded-lg p-3">
                                        <div className="text-xs font-semibold text-red-700 mb-1">Mitigation</div>
                                        <p className="text-sm text-gray-700">{threat.mitigation}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Sources */}
            {data.sources && data.sources.length > 0 && (
                <div className="pt-6 border-t border-gray-200">
                    <div className="text-xs font-semibold text-gray-500 mb-2 flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" />
                        Sources
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {data.sources.map((source, idx) => (
                            <a
                                key={idx}
                                href={source}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-indigo-600 hover:text-indigo-800 underline"
                            >
                                Source {idx + 1}
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CompetitiveLandscape;
