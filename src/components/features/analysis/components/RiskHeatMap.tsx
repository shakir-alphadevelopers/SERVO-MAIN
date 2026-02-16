// src/components/features/analysis/components/RiskHeatMap.tsx
// Risk Heat Map - 2D visualization of Severity × Probability

import React from 'react';
import { AlertTriangle, Shield, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface RiskCategory {
    severity: 'critical' | 'high' | 'medium' | 'low';
    probability: 'very_likely' | 'likely' | 'possible' | 'unlikely';
    trendDirection: 'increasing' | 'stable' | 'decreasing';
    industryComparison: 'above' | 'at' | 'below';
    mitigationStatus: 'mitigated' | 'partially' | 'unmitigated';
    specificRisks: Array<{
        risk: string;
        impact: string;
        mitigation: string;
    }>;
}

interface RiskHeatMapProps {
    data: {
        riskMatrix: {
            financial: RiskCategory;
            operational: RiskCategory;
            regulatory: RiskCategory;
            market: RiskCategory;
            technology: RiskCategory;
        };
        overallRiskScore: number;
        topRisks: Array<{
            category: string;
            risk: string;
            severity: string;
            probability: string;
            urgency: string;
            recommendation: string;
        }>;
        riskTrend: 'improving' | 'stable' | 'deteriorating';
        riskSummary: string;
        sources?: string[];
    };
}

const severityToNumber = (severity: string): number => {
    const map: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
    return map[severity] || 2;
};

const probabilityToNumber = (probability: string): number => {
    const map: Record<string, number> = { very_likely: 4, likely: 3, possible: 2, unlikely: 1 };
    return map[probability] || 2;
};

const getRiskColor = (severity: number, probability: number): string => {
    const score = severity * probability;
    if (score >= 12) return 'bg-red-500';
    if (score >= 8) return 'bg-orange-500';
    if (score >= 4) return 'bg-yellow-500';
    return 'bg-green-500';
};

const TrendIcon: React.FC<{ direction: 'increasing' | 'stable' | 'decreasing' }> = ({ direction }) => {
    if (direction === 'increasing') return <TrendingUp className="w-4 h-4 text-red-600" />;
    if (direction === 'decreasing') return <TrendingDown className="w-4 h-4 text-green-600" />;
    return <Minus className="w-4 h-4 text-gray-600" />;
};

export const RiskHeatMap: React.FC<RiskHeatMapProps> = ({ data }) => {
    if (!data) {
        return <div className="text-center py-12 text-gray-500">No risk data available</div>;
    }

    const categories = [
        { key: 'financial', label: 'Financial', icon: '💰' },
        { key: 'operational', label: 'Operational', icon: '⚙️' },
        { key: 'regulatory', label: 'Regulatory', icon: '📋' },
        { key: 'market', label: 'Market', icon: '📊' },
        { key: 'technology', label: 'Technology', icon: '💻' }
    ];

    return (
        <div className="space-y-8">
            {/* Summary */}
            <div className="bg-gradient-to-r from-red-50 to-orange-50 border border-red-200 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-3">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2 flex items-center gap-2">
                            <AlertTriangle className="w-6 h-6 text-red-600" />
                            Risk Assessment
                        </h2>
                        <p className="text-gray-700 leading-relaxed">{data.riskSummary}</p>
                    </div>
                    <div className="text-center">
                        <div className="text-4xl font-black text-red-600 mb-1">{data.overallRiskScore}</div>
                        <div className="text-xs text-gray-600">Overall Risk Score</div>
                        <div className={`mt-2 px-3 py-1 rounded-full text-xs font-bold ${data.riskTrend === 'improving' ? 'bg-green-100 text-green-700' :
                                data.riskTrend === 'deteriorating' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
                            }`}>
                            {data.riskTrend.toUpperCase()}
                        </div>
                    </div>
                </div>
            </div>

            {/* 2D Heat Map */}
            <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Risk Heat Map (Severity × Probability)</h3>
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                    {/* Axes Labels */}
                    <div className="flex items-center mb-4">
                        <div className="w-32"></div>
                        <div className="flex-1 text-center">
                            <div className="text-sm font-bold text-gray-700 mb-2">PROBABILITY →</div>
                            <div className="flex justify-around text-xs text-gray-600">
                                <span>Unlikely</span>
                                <span>Possible</span>
                                <span>Likely</span>
                                <span>Very Likely</span>
                            </div>
                        </div>
                    </div>

                    {/* Grid */}
                    <div className="flex">
                        {/* Y-axis */}
                        <div className="w-32 flex flex-col justify-around text-xs text-gray-600 pr-4">
                            <div className="text-right font-semibold">Critical</div>
                            <div className="text-right font-semibold">High</div>
                            <div className="text-right font-semibold">Medium</div>
                            <div className="text-right font-semibold">Low</div>
                        </div>

                        {/* Heat Map Grid */}
                        <div className="flex-1 grid grid-cols-4 gap-2">
                            {categories.map(cat => {
                                const risk = data.riskMatrix[cat.key as keyof typeof data.riskMatrix];
                                const severity = severityToNumber(risk.severity);
                                const probability = probabilityToNumber(risk.probability);
                                const color = getRiskColor(severity, probability);

                                // Calculate position in grid (inverted Y for severity)
                                const row = 5 - severity; // Invert so critical is at top
                                const col = probability - 1;
                                const gridPosition = row * 4 + col;

                                return (
                                    <div
                                        key={cat.key}
                                        className={`${color} bg-opacity-20 border-2 ${color.replace('bg-', 'border-')} rounded-lg p-3 hover:scale-105 transition-transform cursor-pointer`}
                                        style={{
                                            gridColumn: col + 1,
                                            gridRow: row + 1
                                        }}
                                        title={`${cat.label}: ${risk.severity} severity, ${risk.probability} probability`}
                                    >
                                        <div className="text-center">
                                            <div className="text-2xl mb-1">{cat.icon}</div>
                                            <div className="text-xs font-bold text-gray-900">{cat.label}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Legend */}
                    <div className="mt-6 pt-4 border-t border-gray-200 flex justify-center gap-4 text-xs">
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-red-500 rounded"></div>
                            <span>Critical Risk</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-orange-500 rounded"></div>
                            <span>High Risk</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-yellow-500 rounded"></div>
                            <span>Medium Risk</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-4 h-4 bg-green-500 rounded"></div>
                            <span>Low Risk</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Risk Categories Detail */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map(cat => {
                    const risk = data.riskMatrix[cat.key as keyof typeof data.riskMatrix];
                    return (
                        <div key={cat.key} className="bg-white border border-gray-200 rounded-xl p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl">{cat.icon}</span>
                                    <h4 className="font-bold text-gray-900">{cat.label}</h4>
                                </div>
                                <TrendIcon direction={risk.trendDirection} />
                            </div>

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Severity:</span>
                                    <span className="font-semibold text-gray-900">{risk.severity}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Probability:</span>
                                    <span className="font-semibold text-gray-900">{risk.probability.replace('_', ' ')}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">vs Industry:</span>
                                    <span className="font-semibold text-gray-900">{risk.industryComparison} average</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-600">Mitigation:</span>
                                    <span className={`font-semibold ${risk.mitigationStatus === 'mitigated' ? 'text-green-600' :
                                            risk.mitigationStatus === 'partially' ? 'text-amber-600' :
                                                'text-red-600'
                                        }`}>
                                        {risk.mitigationStatus}
                                    </span>
                                </div>
                            </div>

                            {risk.specificRisks.length > 0 && (
                                <div className="mt-4 pt-4 border-t border-gray-200">
                                    <div className="text-xs font-semibold text-gray-600 mb-2">Specific Risks:</div>
                                    <ul className="space-y-1">
                                        {risk.specificRisks.slice(0, 2).map((r, idx) => (
                                            <li key={idx} className="text-xs text-gray-700">• {r.risk}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Top Risks */}
            {data.topRisks.length > 0 && (
                <div>
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Shield className="w-5 h-5 text-red-600" />
                        Top Priority Risks
                    </h3>
                    <div className="space-y-3">
                        {data.topRisks.map((risk, idx) => (
                            <div key={idx} className="bg-red-50 border border-red-200 rounded-xl p-4">
                                <div className="flex items-start gap-4">
                                    <div className="flex-shrink-0 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center font-bold text-sm">
                                        {idx + 1}
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <h4 className="font-bold text-red-900">{risk.risk}</h4>
                                            <span className="px-2 py-0.5 bg-red-200 text-red-800 rounded-full text-xs font-semibold">
                                                {risk.urgency}
                                            </span>
                                        </div>
                                        <p className="text-sm text-red-800 mb-2">
                                            {risk.category} • {risk.severity} severity • {risk.probability} probability
                                        </p>
                                        <div className="bg-white border border-red-300 rounded-lg p-3">
                                            <div className="text-xs font-semibold text-red-700 mb-1">Recommendation:</div>
                                            <p className="text-sm text-gray-700">{risk.recommendation}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RiskHeatMap;
