import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, TrendingUp, TrendingDown, Target, Sparkles } from 'lucide-react';
import { DeepInsight } from '@/types';
import { MagneticCard, MagneticButton } from '@/components/shared/ui/MagneticComponents';
import { Card, Badge } from '@/components/shared/ui/UIComponents';
import { HoverGlow, ButtonPressAnimation } from '@/components/shared/ui/PremiumAnimations';

interface InsightCardProps {
    insight: DeepInsight;
    index: number;
    onClick: () => void;
    language: 'ENG' | 'LV';
}

export const InsightCard: React.FC<InsightCardProps> = ({ insight, index, onClick, language }) => {
    const isLV = language === 'LV';
    const [isHovered, setIsHovered] = useState(false);

    // Icon mapping by insightType
    const typeIcons = {
        DRIVER: <TrendingUp className="w-6 h-6" />,
        RISK: <TrendingDown className="w-6 h-6" />,
        OPPORTUNITY: <Target className="w-6 h-6" />
    };

    // Color coding by insightType
    const typeColors = {
        DRIVER: {
            gradient: 'from-emerald-500 via-green-500 to-teal-500',
            variant: 'success' as const,
            glow: '#10b981'
        },
        RISK: {
            gradient: 'from-rose-500 via-red-500 to-pink-500',
            variant: 'warning' as const,
            glow: '#ef4444'
        },
        OPPORTUNITY: {
            gradient: 'from-blue-500 via-indigo-500 to-purple-500',
            variant: 'gradient' as const,
            glow: '#667eea'
        }
    };

    const colors = typeColors[insight.insightType];

    const confidenceVariants = {
        HIGH: 'success' as const,
        MEDIUM: 'warning' as const,
        LOW: 'warning' as const
    };

    // Generate simple sparkline data
    const sparklinePoints = insight.chartData?.slice(0, 7).map((d, i) => {
        const value = typeof d.value === 'number' ? d.value : 50;
        return `${i * 15},${50 - (value / 100) * 40}`;
    }).join(' ') || '0,50 15,45 30,40 45,35 60,30 75,25 90,20';

    return (
        <MagneticCard
            tiltStrength={18}
            glowOnHover={true}
            className="h-full"
        >
            <ButtonPressAnimation onClick={onClick}>
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                        delay: index * 0.08,
                        duration: 0.4,
                        ease: [0.25, 0.1, 0.25, 1]
                    }}
                    onMouseEnter={() => setIsHovered(true)}
                    onMouseLeave={() => setIsHovered(false)}
                    className="h-full"
                >
                    <HoverGlow color={colors.glow}>
                        <Card
                            premium={true}
                            variant={colors.variant}
                            hover={true}
                            className="overflow-hidden h-full flex flex-col"
                        >
                            {/* Header with Gradient */}
                            <div className={`bg-gradient-to-r ${colors.gradient} p-5 text-white relative overflow-hidden`}>
                                {/* Animated background pattern */}
                                <motion.div
                                    className="absolute inset-0 opacity-10"
                                    style={{
                                        backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
                                        backgroundSize: '20px 20px'
                                    }}
                                    animate={{
                                        backgroundPosition: isHovered ? ['0px 0px', '20px 20px'] : '0px 0px'
                                    }}
                                    transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                                />

                                <div className="relative z-10">
                                    {/* Top Row: Icon + Badges */}
                                    <div className="flex items-center justify-between mb-3">
                                        <MagneticButton
                                            strength={0.4}
                                            className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm glow"
                                        >
                                            {typeIcons[insight.insightType]}
                                        </MagneticButton>

                                        <div className="flex gap-2">
                                            <Badge variant="default" size="sm">
                                                <span className="bg-white/90 text-slate-800 px-1 rounded">
                                                    {insight.group || insight.insightType}
                                                </span>
                                            </Badge>
                                            <Badge variant={confidenceVariants[insight.confidence]} size="sm" glow={true}>
                                                {insight.confidence}
                                            </Badge>
                                        </div>
                                    </div>

                                    {/* Title with shimmer */}
                                    <h4 className="text-lg font-black mb-2 line-clamp-2 leading-tight shimmer">
                                        {insight.title}
                                    </h4>

                                    {/* Impact */}
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 opacity-75 pulse-glow" />
                                        <span className="text-sm font-bold">{insight.projectedImpact}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Body */}
                            <div className="p-5 space-y-4 flex-1 flex flex-col">
                                {/* Sparkline with frosted overlay */}
                                <div className="frosted-overlay p-4 rounded-xl">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                            {isLV ? 'Tendence' : 'Trend'}
                                        </span>
                                        <span className="text-xs font-bold text-slate-700">
                                            {insight.chartType.toUpperCase()}
                                        </span>
                                    </div>
                                    <svg viewBox="0 0 100 50" className="w-full h-12">
                                        <motion.polyline
                                            points={sparklinePoints}
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            className="text-slate-700"
                                            initial={{ pathLength: 0 }}
                                            animate={{ pathLength: 1 }}
                                            transition={{ duration: 1, delay: index * 0.1 }}
                                        />
                                    </svg>
                                </div>

                                {/* Observation Preview */}
                                <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed flex-1">
                                    {insight.observation}
                                </p>

                                {/* View Details Button */}
                                <MagneticButton
                                    strength={0.3}
                                    className={`magnetic-button w-full py-3 px-4 bg-gradient-to-r ${colors.gradient} text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md hover-lift`}
                                >
                                    {isLV ? 'Skatīt Detaļas' : 'View Details'}
                                    <motion.div
                                        animate={{ x: isHovered ? 4 : 0 }}
                                        transition={{ duration: 0.2 }}
                                    >
                                        <ArrowRight className="w-4 h-4" />
                                    </motion.div>
                                </MagneticButton>
                            </div>
                        </Card>
                    </HoverGlow>
                </motion.div>
            </ButtonPressAnimation>
        </MagneticCard>
    );
};
