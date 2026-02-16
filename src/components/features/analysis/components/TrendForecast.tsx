// src/components/features/analysis/components/TrendForecast.tsx
// Trend Forecasting Timeline Component

import React, { useState } from 'react';
import { TrendingUp, Calendar, Zap, AlertCircle, Filter } from 'lucide-react';

interface TrendForecastProps {
    data: {
        marketSizeProjections: {
            "12months": {
                value: string;
                growthRate: string;
                confidence: 'high' | 'medium' | 'low';
                assumptions: string[];
            };
            "24months": {
                value: string;
                growthRate: string;
                confidence: 'high' | 'medium' | 'low';
                assumptions: string[];
            };
        };
        technologyDisruptions: Array<{
            technology: string;
            adoptionTimeline: string;
            impact: 'transformative' | 'significant' | 'moderate' | 'minor';
            confidence: 'high' | 'medium' | 'low';
            leadingCompanies: string[];
            description: string;
        }>;
        regulatoryChanges: Array<{
            change: string;
            effectiveDate: string;
            regions: string[];
            impact: string;
            confidence: 'high' | 'medium' | 'low';
        }>;
        customerBehaviorShifts: Array<{
            shift: string;
            timeframe: string;
            impact: string;
            confidence: 'high' | 'medium' | 'low';
        }>;
        competitiveDynamics: Array<{
            trend: string;
            timeframe: string;
            impact: string;
            confidence: 'high' | 'medium' | 'low';
        }>;
        keyMilestones: Array<{
            milestone: string;
            date: string;
            category: 'technology' | 'regulatory' | 'market' | 'competitive';
            significance: 'high' | 'medium' | 'low';
            description: string;
        }>;
        forecastSummary: string;
        sources?: string[];
    };
}

const ConfidenceBadge: React.FC<{ level: 'high' | 'medium' | 'low' }> = ({ level }) => {
    const config = {
        high: { color: 'bg-green-100 text-green-700 border-green-300', label: 'High Confidence' },
        medium: { color: 'bg-amber-100 text-amber-700 border-amber-300', label: 'Medium Confidence' },
        low: { color: 'bg-gray-100 text-gray-600 border-gray-300', label: 'Low Confidence' }
    };

    const { color, label } = config[level];

    return (
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${color}`}>
            {label}
        </span>
    );
};

export const TrendForecast: React.FC<TrendForecastProps> = ({ data }) => {
    const [categoryFilter, setCategoryFilter] = useState<'all' | 'technology' | 'regulatory' | 'market' | 'competitive'>('all');

    if (!data) {
        return <div className="text-center py-12 text-gray-500">No forecast data available</div>;
    }

    const filteredMilestones = categoryFilter === 'all'
        ? data.keyMilestones
        : data.keyMilestones.filter(m => m.category === categoryFilter);

    return (
        <div className="space-y-8">
            {/* Summary */}
            <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <TrendingUp className="w-6 h-6 text-purple-600" />
                    Market Forecast (2025-2026)
                </h2>
                <p className="text-gray-700 leading-relaxed">{data.forecastSummary}</p>
            </div>

            {/* Market Size Projections */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-bold text-gray-900">12-Month Projection</h3>
                        <ConfidenceBadge level={data.marketSizeProjections["12months"].confidence} />
                    </div>
                    <div className="text-3xl font-black text-indigo-600 mb-2">
                        {data.marketSizeProjections["12months"].value}
                    </div>
                    <div className="text-lg font-semibold text-green-600 mb-4">
                        {data.marketSizeProjections["12months"].growthRate} Growth
                    </div>
                    <div className="text-sm text-gray-600">
                        <div className="font-semibold mb-2">Key Assumptions:</div>
                        <ul className="space-y-1">
                            {data.marketSizeProjections["12months"].assumptions.map((assumption, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                    <span className="text-indigo-500 mt-0.5">•</span>
                                    <span>{assumption}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-bold text-gray-900">24-Month Projection</h3>
                        <ConfidenceBadge level={data.marketSizeProjections["24months"].confidence} />
                    </div>
                    <div className="text-3xl font-black text-purple-600 mb-2">
                        {data.marketSizeProjections["24months"].value}
                    </div>
                    <div className="text-lg font-semibold text-green-600 mb-4">
                        {data.marketSizeProjections["24months"].growthRate} Growth
                    </div>
                    <div className="text-sm text-gray-600">
                        <div className="font-semibold mb-2">Key Assumptions:</div>
                        <ul className="space-y-1">
                            {data.marketSizeProjections["24months"].assumptions.map((assumption, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                    <span className="text-purple-500 mt-0.5">•</span>
                                    <span>{assumption}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>

            {/* Technology Disruptions */}
            {data.technologyDisruptions.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-yellow-600" />
                        Technology Disruptions
                    </h3>
                    <div className="space-y-4">
                        {data.technologyDisruptions.map((tech, idx) => (
                            <div key={idx} className="bg-yellow-50 border border-yellow-200 rounded-xl p-5">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <h4 className="font-bold text-gray-900">{tech.technology}</h4>
                                        <p className="text-sm text-gray-600 mt-1">{tech.adoptionTimeline}</p>
                                    </div>
                                    <div className="flex flex-col items-end gap-2">
                                        <ConfidenceBadge level={tech.confidence} />
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${tech.impact === 'transformative' ? 'bg-red-100 text-red-700' :
                                                tech.impact === 'significant' ? 'bg-orange-100 text-orange-700' :
                                                    tech.impact === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                                                        'bg-gray-100 text-gray-700'
                                            }`}>
                                            {tech.impact.toUpperCase()} Impact
                                        </span>
                                    </div>
                                </div>
                                <p className="text-sm text-gray-700 mb-3">{tech.description}</p>
                                {tech.leadingCompanies.length > 0 && (
                                    <div className="text-xs text-gray-600">
                                        <span className="font-semibold">Leading Companies:</span> {tech.leadingCompanies.join(', ')}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Timeline with Milestones */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-indigo-600" />
                        Key Milestones Timeline
                    </h3>
                    <div className="flex gap-2">
                        {['all', 'technology', 'regulatory', 'market', 'competitive'].map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCategoryFilter(cat as any)}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${categoryFilter === cat
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                            >
                                {cat.charAt(0).toUpperCase() + cat.slice(1)}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="relative">
                    {/* Timeline Line */}
                    <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200" />

                    {/* Milestones */}
                    <div className="space-y-6">
                        {filteredMilestones.map((milestone, idx) => (
                            <div key={idx} className="relative pl-20">
                                {/* Date Badge */}
                                <div className="absolute left-0 top-0 w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center border-4 border-white shadow-md">
                                    <div className="text-center">
                                        <div className="text-xs font-bold text-indigo-900">
                                            {milestone.date.split('-')[1]}
                                        </div>
                                        <div className="text-[10px] text-indigo-600">
                                            {milestone.date.split('-')[0]}
                                        </div>
                                    </div>
                                </div>

                                {/* Milestone Card */}
                                <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="font-bold text-gray-900">{milestone.milestone}</h4>
                                        <div className="flex gap-2">
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${milestone.category === 'technology' ? 'bg-yellow-100 text-yellow-700' :
                                                    milestone.category === 'regulatory' ? 'bg-blue-100 text-blue-700' :
                                                        milestone.category === 'market' ? 'bg-green-100 text-green-700' :
                                                            'bg-purple-100 text-purple-700'
                                                }`}>
                                                {milestone.category}
                                            </span>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${milestone.significance === 'high' ? 'bg-red-100 text-red-700' :
                                                    milestone.significance === 'medium' ? 'bg-orange-100 text-orange-700' :
                                                        'bg-gray-100 text-gray-600'
                                                }`}>
                                                {milestone.significance} significance
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-sm text-gray-600">{milestone.description}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TrendForecast;
