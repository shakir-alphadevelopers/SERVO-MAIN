import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Lightbulb, Trophy, Target, AlertTriangle } from 'lucide-react';
import type { CampaignInsights, AdPlatform } from '@/services/storage/types';

interface InsightsTabProps {
    insights: CampaignInsights | null;
    platform: AdPlatform;
}

export default function InsightsTab({ insights, platform }: InsightsTabProps) {
    if (!insights) {
        return (
            <div className="text-center py-12 bg-white rounded-lg border border-dashed">
                <Lightbulb className="w-12 h-12 text-yellow-400 mx-auto mb-3 opacity-50" />
                <h3 className="text-lg font-medium text-gray-900">No Insights Generated Yet</h3>
                <p className="text-gray-500">AI analysis is processing or data is insufficient.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Top Winning Combination */}
            {insights.best_combination && (
                <Card className="bg-gradient-to-r from-indigo-50 to-white border-indigo-100">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-indigo-900">
                            <Trophy className="w-5 h-5 text-indigo-600" />
                            Winning Combination
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="space-y-1">
                                <span className="text-xs uppercase tracking-wider text-indigo-500 font-bold">Creative</span>
                                <p className="font-medium text-gray-900">ID: {insights.best_combination.creative_id}</p>
                            </div>
                            <div className="space-y-1">
                                <span className="text-xs uppercase tracking-wider text-indigo-500 font-bold">Performance</span>
                                <div className="flex gap-4">
                                    <div>
                                        <span className="text-lg font-bold text-green-600">{insights.best_combination.performance.roas.toFixed(2)}x</span>
                                        <span className="text-xs text-gray-500 ml-1">ROAS</span>
                                    </div>
                                    <div>
                                        <span className="text-lg font-bold text-gray-900">${insights.best_combination.performance.cpa.toFixed(2)}</span>
                                        <span className="text-xs text-gray-500 ml-1">CPA</span>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <span className="text-xs uppercase tracking-wider text-indigo-500 font-bold">Placement</span>
                                <p className="font-medium text-gray-900">{insights.best_combination.placement}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Detailed Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Target className="w-5 h-5 text-blue-500" />
                            Top Performers
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {insights.best_primary_text && (
                            <div>
                                <span className="text-xs text-gray-500 uppercase">Best Primary Text</span>
                                <p className="text-sm mt-1 p-2 bg-slate-50 rounded border border-slate-100">"{insights.best_primary_text}"</p>
                            </div>
                        )}
                        {insights.best_headline && (
                            <div>
                                <span className="text-xs text-gray-500 uppercase">Best Headline</span>
                                <p className="text-sm mt-1 p-2 bg-slate-50 rounded border border-slate-100">"{insights.best_headline}"</p>
                            </div>
                        )}
                        {insights.best_placement && (
                            <div>
                                <span className="text-xs text-gray-500 uppercase">Best Placement</span>
                                <p className="text-sm mt-1 font-medium">{insights.best_placement}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Lightbulb className="w-5 h-5 text-yellow-500" />
                            AI Recommendations
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-3">
                            {insights.recommendations.map((rec, i) => (
                                <li key={i} className="flex gap-3 items-start text-sm text-gray-700">
                                    <span className="flex-shrink-0 w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5" />
                                    {rec}
                                </li>
                            ))}
                            {insights.recommendations.length === 0 && (
                                <li className="text-gray-400 italic">No specific recommendations at this time.</li>
                            )}
                        </ul>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
