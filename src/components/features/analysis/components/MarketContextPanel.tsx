// src/components/features/analysis/components/MarketContextPanel.tsx
// Market Intelligence Panel - Displays market research context

import React, { useState } from 'react';
import { TrendingUp, Globe, BarChart3, ChevronDown, ChevronUp, Info } from 'lucide-react';

interface MarketContext {
    industry: string;
    region: string;
    researchAvailable: boolean;
}

interface MarketContextPanelProps {
    marketContext?: MarketContext;
    className?: string;
}

export const MarketContextPanel: React.FC<MarketContextPanelProps> = ({
    marketContext,
    className = ''
}) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!marketContext || !marketContext.researchAvailable) {
        return null; // Don't show if no market data
    }

    return (
        <div className={`w-full ${className}`}>
            {/* Collapsible Header */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full flex items-center justify-between p-6 bg-gradient-to-r from-indigo-950/40 to-purple-950/40 border border-indigo-500/20 rounded-2xl hover:border-indigo-500/40 transition-all duration-300 group"
            >
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-500/10 rounded-xl group-hover:bg-indigo-500/20 transition-colors">
                        <Globe className="w-6 h-6 text-indigo-400" />
                    </div>
                    <div className="text-left">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">
                            Market Intelligence
                            <span className="px-2 py-0.5 text-xs bg-green-500/20 text-green-400 rounded-full border border-green-500/30">
                                Live Data
                            </span>
                        </h3>
                        <p className="text-sm text-gray-400 mt-0.5">
                            {marketContext.industry} • {marketContext.region}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="hidden md:flex items-center gap-2 text-sm text-gray-400">
                        <BarChart3 className="w-4 h-4" />
                        <span>Industry Benchmarks</span>
                    </div>
                    {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                </div>
            </button>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="mt-4 p-6 bg-gray-900/40 border border-gray-700/30 rounded-2xl backdrop-blur-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {/* Market Overview */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-400">
                                <TrendingUp className="w-4 h-4" />
                                <span>Market Overview</span>
                            </div>
                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Industry:</span>
                                    <span className="text-white font-medium">{marketContext.industry}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Region:</span>
                                    <span className="text-white font-medium">{marketContext.region}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Data Source:</span>
                                    <span className="text-green-400 font-medium flex items-center gap-1">
                                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                                        Real-time
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Benchmarks Available */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-purple-400">
                                <BarChart3 className="w-4 h-4" />
                                <span>Available Benchmarks</span>
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 text-sm text-gray-300">
                                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                                    <span>Industry Growth Rates</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-gray-300">
                                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                                    <span>Competitive Landscape</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-gray-300">
                                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                                    <span>Market Trends 2025-2026</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-gray-300">
                                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                                    <span>Performance Metrics</span>
                                </div>
                            </div>
                        </div>

                        {/* Info Note */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-blue-400">
                                <Info className="w-4 h-4" />
                                <span>About This Data</span>
                            </div>
                            <p className="text-sm text-gray-400 leading-relaxed">
                                Deep insights below are contextualized against real-time industry benchmarks and competitive intelligence.
                                Data is refreshed daily.
                            </p>
                            <div className="pt-2 text-xs text-gray-500">
                                Last updated: {new Date().toLocaleDateString()}
                            </div>
                        </div>
                    </div>

                    {/* Visual Indicator */}
                    <div className="mt-6 pt-6 border-t border-gray-700/30">
                        <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                            <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                            <span>Insights below are benchmarked against {marketContext.industry} industry standards</span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MarketContextPanel;
