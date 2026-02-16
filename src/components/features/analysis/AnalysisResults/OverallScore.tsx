import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Target, Info, ChevronDown, ChevronUp } from 'lucide-react';
import { Card } from '@/components/shared/ui/UIComponents';
import { MagneticCard } from '@/components/shared/ui/MagneticComponents';
import { AnimatedSparkline } from '@/components/shared/charts/AnimatedSparkline';
import { motion } from 'framer-motion';

interface ScorePillar {
    pillar: 'Performance' | 'Delivery' | 'Creative' | 'Structure';
    weight: number;
    subScore: number;
    drivers: string[];
}

interface OverallScoreProps {
    score: number;
    trend?: number;
    justification: string;
    language: 'ENG' | 'LV';
    breakdown?: ScorePillar[];
    formulaText?: string;
}

export const OverallScore: React.FC<OverallScoreProps> = ({
    score,
    trend,
    justification,
    language,
    breakdown,
    formulaText
}) => {
    const isLV = language === 'LV';
    const [showBreakdown, setShowBreakdown] = useState(false);
    const [showFormula, setShowFormula] = useState(false);

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-emerald-600';
        if (score >= 60) return 'text-amber-600';
        return 'text-rose-600';
    };

    const getScoreBg = (score: number) => {
        if (score >= 80) return 'from-emerald-500 to-teal-500';
        if (score >= 60) return 'from-amber-500 to-orange-500';
        return 'from-rose-500 to-pink-500';
    };

    const getScoreRating = (score: number) => {
        if (score >= 80) return isLV ? 'Izcili' : 'Excellent';
        if (score >= 60) return isLV ? 'Labi' : 'Good';
        if (score >= 40) return isLV ? 'Vidēji' : 'Average';
        return isLV ? 'Kritiski' : 'Critical';
    };

    const pillarColors = {
        Performance: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', bar: 'bg-blue-500' },
        Delivery: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700', bar: 'bg-purple-500' },
        Creative: { bg: 'bg-pink-50', border: 'border-pink-200', text: 'text-pink-700', bar: 'bg-pink-500' },
        Structure: { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', bar: 'bg-green-500' }
    };

    const pillarLabels = {
        Performance: isLV ? 'Veiktspēja' : 'Performance',
        Delivery: isLV ? 'Piegāde' : 'Delivery',
        Creative: isLV ? 'Radošums' : 'Creative',
        Structure: isLV ? 'Struktūra' : 'Structure'
    };

    // Generate sparkline data for trend visualization
    const sparklineData = trend !== undefined ? [
        { value: score - Math.abs(trend) },
        { value: score - Math.abs(trend) * 0.7 },
        { value: score - Math.abs(trend) * 0.3 },
        { value: score }
    ] : [];

    return (
        <MagneticCard tiltStrength={8} glowOnHover={score >= 80}>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
            >
                <Card className="p-8 relative overflow-hidden" premium={true}>
                    {/* Background Gradient */}
                    <div className={`absolute top-0 right-0 w-96 h-96 bg-gradient-to-br ${getScoreBg(score)} opacity-5 blur-3xl rounded-full`} />

                    <div className="relative z-10">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-lg">
                                    <Target className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest">
                                        {isLV ? 'Kopējais Vērtējums' : 'Overall Performance Score'}
                                    </h3>
                                    <p className="text-xs text-slate-400 mt-0.5">
                                        {isLV ? 'Aprēķināts no visām dimensijām' : 'Calculated from all dimensions'}
                                    </p>
                                </div>
                            </div>

                            {/* Formula Tooltip */}
                            {formulaText && (
                                <button
                                    onClick={() => setShowFormula(!showFormula)}
                                    className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                                    title={isLV ? 'Rādīt formulu' : 'Show formula'}
                                >
                                    <Info className="w-5 h-5 text-slate-400" />
                                </button>
                            )}
                        </div>

                        {/* Formula Explanation (Collapsible) */}
                        {showFormula && formulaText && (
                            <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <span className="text-lg">📐</span>
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-xs font-black text-blue-600 uppercase tracking-wider mb-2">
                                            {isLV ? 'Aprēķina Formula' : 'Calculation Formula'}
                                        </p>
                                        <p className="text-sm text-blue-900 leading-relaxed font-mono">
                                            {formulaText}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Score Display */}
                        <div className="flex items-center gap-12 mb-8">
                            {/* Large Score */}
                            <div className="flex-shrink-0">
                                <div className={`text-8xl font-black ${getScoreColor(score)} tracking-tighter leading-none`}>
                                    {score}
                                </div>
                                <div className="text-3xl font-bold text-slate-400 -mt-1">
                                    /100
                                </div>
                                <div className={`text-lg font-bold ${getScoreColor(score)} mt-2`}>
                                    {getScoreRating(score)}
                                </div>
                            </div>

                            {/* Vertical Divider */}
                            <div className="w-px h-32 bg-slate-200" />

                            {/* Trend & Quick Stats */}
                            <div className="flex-1">
                                {/* Trend */}
                                {trend !== undefined && (
                                    <div className={`flex items-center gap-2 text-base font-bold mb-4 ${trend > 0 ? 'text-emerald-600' : trend < 0 ? 'text-rose-600' : 'text-slate-600'
                                        }`}>
                                        {trend > 0 ? (
                                            <TrendingUp className="w-5 h-5" />
                                        ) : trend < 0 ? (
                                            <TrendingDown className="w-5 h-5" />
                                        ) : null}
                                        <span>
                                            {trend > 0 ? '+' : ''}{trend}% {isLV ? 'pret iepriekšējo periodu' : 'vs last period'}
                                        </span>
                                    </div>
                                )}

                                {/* Sparkline Trend Visualization */}
                                {sparklineData.length > 0 && (
                                    <div className="mb-4">
                                        <AnimatedSparkline
                                            data={sparklineData}
                                            color={trend && trend > 0 ? '#10b981' : trend && trend < 0 ? '#ef4444' : '#667eea'}
                                            height={40}
                                            showTrend={true}
                                        />
                                    </div>
                                )}

                                {/* Justification */}
                                <div className="text-sm text-slate-600 leading-relaxed font-medium">
                                    {justification}
                                </div>
                            </div>
                        </div>

                        {/* Score Breakdown (Collapsible) */}
                        {breakdown && breakdown.length > 0 && (
                            <div className="mt-6">
                                <button
                                    onClick={() => setShowBreakdown(!showBreakdown)}
                                    className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors"
                                >
                                    <span className="text-sm font-black text-slate-700 uppercase tracking-wider">
                                        {isLV ? 'Detalizēts Sadalījums' : 'Detailed Breakdown'}
                                    </span>
                                    {showBreakdown ? (
                                        <ChevronUp className="w-5 h-5 text-slate-500" />
                                    ) : (
                                        <ChevronDown className="w-5 h-5 text-slate-500" />
                                    )}
                                </button>

                                {showBreakdown && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="mt-4 space-y-4"
                                    >
                                        {breakdown.map((pillar, index) => {
                                            const colors = pillarColors[pillar.pillar];
                                            return (
                                                <motion.div
                                                    key={pillar.pillar}
                                                    initial={{ opacity: 0, x: -20 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    transition={{ delay: index * 0.1 }}
                                                    className={`p-4 ${colors.bg} border ${colors.border} rounded-xl`}
                                                >
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div>
                                                            <h4 className={`text-sm font-black ${colors.text} uppercase tracking-wider`}>
                                                                {pillarLabels[pillar.pillar]}
                                                            </h4>
                                                            <p className="text-xs text-slate-500 mt-0.5">
                                                                {isLV ? 'Svars' : 'Weight'}: {(pillar.weight * 100).toFixed(0)}%
                                                            </p>
                                                        </div>
                                                        <div className={`text-3xl font-black ${colors.text}`}>
                                                            {pillar.subScore}
                                                        </div>
                                                    </div>

                                                    {/* Progress Bar */}
                                                    <div className="w-full bg-white rounded-full h-2 mb-3">
                                                        <div
                                                            className={`${colors.bar} h-2 rounded-full transition-all duration-1000`}
                                                            style={{ width: `${pillar.subScore}%` }}
                                                        />
                                                    </div>

                                                    {/* Drivers */}
                                                    {pillar.drivers && pillar.drivers.length > 0 && (
                                                        <div className="space-y-1">
                                                            {pillar.drivers.map((driver, i) => (
                                                                <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                                                                    <span className="text-slate-400">•</span>
                                                                    <span>{driver}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </motion.div>
                                            );
                                        })}
                                    </motion.div>
                                )}
                            </div>
                        )}
                    </div>
                </Card>
            </motion.div>
        </MagneticCard>
    );
};
