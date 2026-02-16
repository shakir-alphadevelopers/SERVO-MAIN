import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as Dialog from '@radix-ui/react-dialog';
import { DeepInsight } from '@/types';
import { BarChart } from './DeepInsights/BarChart';
import { LineChart } from './DeepInsights/LineChart';
import { PieChart } from './DeepInsights/PieChart';
import { Badge } from '@/components/shared/ui/UIComponents';

interface InsightSheetProps {
    insight: DeepInsight | null;
    isOpen: boolean;
    onClose: () => void;
    language: 'ENG' | 'LV';
}

export function InsightSheet({ insight, isOpen, onClose, language }: InsightSheetProps) {
    const isLV = language === 'LV';

    if (!insight) return null;

    // Color scheme based on insight type
    const colorScheme = {
        DRIVER: {
            variant: 'success' as const,
            accent: 'text-emerald-600'
        },
        RISK: {
            variant: 'warning' as const,
            accent: 'text-rose-600'
        },
        OPPORTUNITY: {
            variant: 'info' as const,
            accent: 'text-blue-600'
        }
    };

    const colors = colorScheme[insight.group || insight.insightType];

    // Confidence badge variants
    const confidenceVariants = {
        HIGH: 'success' as const,
        MEDIUM: 'warning' as const,
        LOW: 'default' as const
    };

    // Render chart based on type
    const renderChart = () => {
        const chartProps = {
            data: insight.chartData.map(d => ({ ...d, value: typeof d.value === 'number' ? d.value : parseFloat(String(d.value)) || 0 })),
            spec: insight.chartSpec,
            height: 400
        };

        switch (insight.chartType) {
            case 'bar':
                return <BarChart {...chartProps} />;
            case 'line':
                return <LineChart {...chartProps} />;
            case 'pie':
                return <PieChart {...chartProps} />;
            default:
                return null;
        }
    };

    return (
        <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <Dialog.Portal>
                {/* Overlay with blur */}
                <Dialog.Overlay asChild>
                    <motion.div
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    />
                </Dialog.Overlay>

                {/* Sheet Content */}
                <Dialog.Content asChild>
                    <motion.div
                        className="fixed right-0 top-0 h-full w-full max-w-3xl liquid-glass-premium shadow-2xl z-50 overflow-y-auto"
                        initial={{ x: '100%' }}
                        animate={{ x: 0 }}
                        exit={{ x: '100%' }}
                        transition={{
                            type: 'spring',
                            stiffness: 300,
                            damping: 30
                        }}
                    >
                        <div className="p-8">
                            {/* Header */}
                            <div className="flex items-start justify-between mb-6">
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Badge variant={colors.variant} size="md">
                                            {insight.group || insight.insightType}
                                        </Badge>
                                        <Badge variant={confidenceVariants[insight.confidence]} size="md">
                                            {insight.confidence} {isLV ? 'UZTICAMĪBA' : 'CONFIDENCE'}
                                        </Badge>
                                    </div>
                                    <Dialog.Title className="text-3xl font-black text-slate-900 mb-2 shimmer">
                                        {insight.title}
                                    </Dialog.Title>
                                    <div className={`text-lg font-bold ${colors.accent}`}>
                                        {insight.projectedImpact}
                                    </div>
                                </div>

                                {/* Close Button */}
                                <Dialog.Close className="rounded-full p-2 hover:bg-slate-100 transition-colors hover-lift">
                                    <svg className="w-6 h-6 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </Dialog.Close>
                            </div>

                            {/* Chart */}
                            <div className="frosted-overlay p-6 mb-8 rounded-2xl">
                                {renderChart()}
                                {insight.chartReason && (
                                    <p className="text-sm text-slate-600 mt-4 italic">
                                        {insight.chartReason}
                                    </p>
                                )}
                            </div>

                            {/* 4 Sections */}
                            <div className="space-y-6">
                                {/* Observation */}
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.1 }}
                                    className="border-l-4 border-blue-400 pl-6 py-2"
                                >
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-blue-600 mb-2">
                                        📊 {isLV ? 'Novērojums' : 'Observation'}
                                    </h3>
                                    <p className="text-slate-700 leading-relaxed">
                                        {insight.observation}
                                    </p>
                                </motion.div>

                                {/* Conclusion */}
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className="border-l-4 border-purple-400 pl-6 py-2"
                                >
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-purple-600 mb-2">
                                        💡 {isLV ? 'Secinājums' : 'Conclusion'}
                                    </h3>
                                    <p className="text-slate-700 leading-relaxed">
                                        {insight.conclusion}
                                    </p>
                                </motion.div>

                                {/* Justification */}
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className="border-l-4 border-green-400 pl-6 py-2"
                                >
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-green-600 mb-2">
                                        ✅ {isLV ? 'Pamatojums' : 'Justification'}
                                    </h3>
                                    <p className="text-slate-700 leading-relaxed">
                                        {insight.justification}
                                    </p>
                                </motion.div>

                                {/* Recommendation */}
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.4 }}
                                    className="border-l-4 border-orange-400 pl-6 py-2 rounded-r-lg frosted-overlay"
                                >
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-orange-600 mb-2">
                                        🚀 {isLV ? 'Ieteikums' : 'Recommendation'}
                                    </h3>
                                    <p className="text-slate-900 leading-relaxed font-medium">
                                        {insight.recommendation}
                                    </p>
                                </motion.div>
                            </div>

                            {/* Evidence Section (if available) */}
                            {insight.chartSpec && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.5 }}
                                    className="mt-8 p-6 frosted-overlay rounded-xl"
                                >
                                    <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600 mb-3">
                                        📋 {isLV ? 'Pierādījumi' : 'Evidence'}
                                    </h3>
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <span className="text-slate-500">{isLV ? 'Metrika' : 'Metric'}:</span>
                                            <span className="ml-2 font-medium text-slate-900">{insight.chartSpec.metricName}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500">{isLV ? 'Vienība' : 'Unit'}:</span>
                                            <span className="ml-2 font-medium text-slate-900">{insight.chartSpec.unit || 'N/A'}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500">{isLV ? 'Diagrammas tips' : 'Chart Type'}:</span>
                                            <span className="ml-2 font-medium text-slate-900 capitalize">{insight.chartType}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-500">{isLV ? 'Datu punkti' : 'Data Points'}:</span>
                                            <span className="ml-2 font-medium text-slate-900">{insight.chartData.length}</span>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </motion.div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
