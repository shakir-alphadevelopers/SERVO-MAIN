import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, FileText, Activity, ChevronDown, ChevronUp } from 'lucide-react';
import { AdPilotAnalysis } from '@/types';

interface SynthesisStatusProps {
    meta: AdPilotAnalysis['_meta'];
}

export const SynthesisStatus: React.FC<SynthesisStatusProps> = ({ meta }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    if (!meta || meta.type !== 'synthesis') return null;

    const { quality, statistics, insights, reportsCombined, warnings = [] } = meta;
    const confidence = quality?.confidenceScore || 0;
    const contradictions = insights?.contradictionsFound || 0;

    const getConfidenceColor = (score: number) => {
        if (score >= 80) return 'text-emerald-600 bg-emerald-50 border-emerald-200';
        if (score >= 60) return 'text-amber-600 bg-amber-50 border-amber-200';
        return 'text-rose-600 bg-rose-50 border-rose-200';
    };

    const getConfidenceLabel = (score: number) => {
        if (score >= 80) return 'High Confidence';
        if (score >= 60) return 'Medium Confidence';
        return 'Low Confidence';
    };

    const getConfidenceDescription = (score: number) => {
        if (score >= 80) return 'Strong cross-file patterns detected. Recommendations are reliable.';
        if (score >= 60) return 'Moderate data quality. Some patterns detected but with caveats.';
        return 'Limited data quality or significant contradictions. Use insights with caution.';
    };

    return (
        <div className="w-full bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden mb-8 animate-in fade-in slide-in-from-top-4 duration-700">
            {/* Main Header */}
            <div className="p-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">

                    {/* Left: File Count */}
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                            <FileText className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-slate-900">
                                Multi-File Synthesis
                            </h3>
                            <p className="text-sm font-bold text-slate-500">
                                {reportsCombined} files analyzed & merged
                            </p>
                        </div>
                    </div>

                    {/* Right: Key Metrics */}
                    <div className="flex flex-wrap gap-3">
                        {/* Confidence Badge */}
                        <div className={`px-4 py-2 rounded-xl border flex items-center gap-2 ${getConfidenceColor(confidence)}`}>
                            {confidence >= 70 ? <CheckCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                            <div className="text-left">
                                <div className="text-xs font-black uppercase tracking-wider">
                                    {getConfidenceLabel(confidence)}
                                </div>
                                <div className="text-lg font-black">
                                    {confidence}%
                                </div>
                            </div>
                        </div>

                        {/* Patterns Badge */}
                        {insights && (
                            <div className="px-4 py-2 rounded-xl border border-indigo-100 bg-indigo-50 text-indigo-600 flex items-center gap-2">
                                <Activity className="w-4 h-4" />
                                <div className="text-left">
                                    <div className="text-xs font-black uppercase tracking-wider">
                                        Patterns
                                    </div>
                                    <div className="text-lg font-black">
                                        {(insights.criticalPatterns || 0) + (insights.strongPatterns || 0)}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Contradictions Badge */}
                        {contradictions > 0 && (
                            <div className="px-4 py-2 rounded-xl border border-amber-100 bg-amber-50 text-amber-600 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                <div className="text-left">
                                    <div className="text-xs font-black uppercase tracking-wider">
                                        Conflicts
                                    </div>
                                    <div className="text-lg font-black">
                                        {contradictions}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Description */}
                <div className="mt-4 p-4 bg-slate-50 rounded-xl">
                    <p className="text-sm font-medium text-slate-700">
                        {getConfidenceDescription(confidence)}
                    </p>
                </div>

                {/* Expand Button */}
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="mt-4 w-full flex items-center justify-center gap-2 text-sm font-bold text-slate-600 hover:text-indigo-600 transition-colors"
                >
                    {isExpanded ? (
                        <>
                            <ChevronUp className="w-4 h-4" />
                            Hide Details
                        </>
                    ) : (
                        <>
                            <ChevronDown className="w-4 h-4" />
                            Show Quality Breakdown
                        </>
                    )}
                </button>
            </div>

            {/* Expanded Details */}
            {isExpanded && (
                <div className="border-t border-slate-100 p-6 bg-slate-50/50 animate-in slide-in-from-top-2 duration-300">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* Left: Confidence Factors */}
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3">
                                Confidence Factors
                            </h4>
                            <div className="space-y-2">
                                {quality?.confidenceFactors?.slice(0, 5).map((factor: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between p-2 bg-white rounded-lg">
                                        <span className="text-sm font-medium text-slate-700">
                                            {factor.factor.replace(/_/g, ' ')}
                                        </span>
                                        <span className={`text-sm font-bold ${factor.impact > 0 ? 'text-emerald-600' : 'text-rose-600'
                                            }`}>
                                            {factor.impact > 0 ? '+' : ''}{factor.impact}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Right: Pattern Breakdown */}
                        <div>
                            <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3">
                                Cross-File Patterns
                            </h4>
                            <div className="space-y-3">
                                {insights?.topPatterns?.slice(0, 3).map((pattern: any, i: number) => (
                                    <div key={i} className="p-3 bg-white rounded-lg border border-slate-100">
                                        <div className="flex items-start justify-between mb-1">
                                            <span className="text-sm font-bold text-slate-900">
                                                {pattern.title}
                                            </span>
                                            <span className={`text-xs font-black px-2 py-1 rounded ${pattern.strength === 'critical' ? 'bg-rose-100 text-rose-700' :
                                                    pattern.strength === 'strong' ? 'bg-amber-100 text-amber-700' :
                                                        'bg-slate-100 text-slate-600'
                                                }`}>
                                                {pattern.strength?.toUpperCase()}
                                            </span>
                                        </div>
                                        <div className="flex gap-4 text-xs text-slate-500">
                                            <span>{pattern.frequency} files</span>
                                            <span>•</span>
                                            <span>{pattern.avgSimilarity}% match</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Warnings */}
                    {warnings.length > 0 && (
                        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                            <h4 className="text-xs font-black uppercase tracking-widest text-amber-700 mb-2 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                Quality Warnings
                            </h4>
                            <ul className="space-y-1">
                                {warnings.map((warn: string, i: number) => (
                                    <li key={i} className="text-sm font-medium text-amber-800">
                                        • {warn}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Statistics */}
                    {statistics && (
                        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="text-center p-3 bg-white rounded-lg">
                                <div className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">
                                    Avg Score
                                </div>
                                <div className="text-2xl font-black text-slate-900">
                                    {statistics.avgScore}
                                </div>
                            </div>
                            <div className="text-center p-3 bg-white rounded-lg">
                                <div className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">
                                    Range
                                </div>
                                <div className="text-2xl font-black text-slate-900">
                                    {statistics.minScore}-{statistics.maxScore}
                                </div>
                            </div>
                            <div className="text-center p-3 bg-white rounded-lg">
                                <div className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">
                                    Std Dev
                                </div>
                                <div className="text-2xl font-black text-slate-900">
                                    {statistics.scoreStdDev}
                                </div>
                            </div>
                            <div className="text-center p-3 bg-white rounded-lg">
                                <div className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-1">
                                    Patterns
                                </div>
                                <div className="text-2xl font-black text-slate-900">
                                    {insights?.totalClusters || 0}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
