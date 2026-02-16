import { useState } from 'react';
import { AuditResult, Finding } from '@/types';
import { FindingCard } from './FindingCard';
import { ChevronDown, ChevronUp, AlertCircle, Lightbulb, Calendar, Database } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PIResultsDashboardProps {
    result: AuditResult;
    onOpenDeepDive: (finding: Finding) => void;
}

export const PIResultsDashboard: React.FC<PIResultsDashboardProps> = ({
    result,
    onOpenDeepDive
}) => {
    const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
        new Set(['critical', 'opportunities'])
    );

    const toggleCategory = (category: string) => {
        const newExpanded = new Set(expandedCategories);
        if (newExpanded.has(category)) {
            newExpanded.delete(category);
        } else {
            newExpanded.add(category);
        }
        setExpandedCategories(newExpanded);
    };

    const categories = [
        {
            id: 'critical',
            title: 'Critical Issues',
            icon: AlertCircle,
            color: 'red',
            findings: result.findings.critical,
            defaultExpanded: true
        },
        {
            id: 'opportunities',
            title: 'Opportunities',
            icon: Lightbulb,
            color: 'green',
            findings: result.findings.opportunities,
            defaultExpanded: true
        }
    ];

    return (
        <div className="max-w-6xl mx-auto">
            {/* Executive Summary */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-3xl p-8 mb-8 shadow-xl"
            >
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                        <span className="text-2xl">🎯</span>
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-white">Audit Complete</h2>
                        <p className="text-sm text-slate-400">Analysis finished in {(result.processingTime / 1000).toFixed(1)}s</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <Database className="w-4 h-4 text-slate-400" />
                            <div className="text-xs text-slate-400 uppercase tracking-wider">Records</div>
                        </div>
                        <div className="text-3xl font-black text-white">
                            {result.executiveSummary.recordsAnalyzed.toLocaleString()}
                        </div>
                    </div>

                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <Calendar className="w-4 h-4 text-slate-400" />
                            <div className="text-xs text-slate-400 uppercase tracking-wider">Period</div>
                        </div>
                        <div className="text-sm font-bold text-white">
                            {result.executiveSummary.period}
                        </div>
                    </div>

                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <AlertCircle className="w-4 h-4 text-red-400" />
                            <div className="text-xs text-slate-400 uppercase tracking-wider">Critical</div>
                        </div>
                        <div className="text-3xl font-black text-red-400">
                            {result.executiveSummary.criticalIssues}
                        </div>
                    </div>

                    <div className="text-center">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <Lightbulb className="w-4 h-4 text-emerald-400" />
                            <div className="text-xs text-slate-400 uppercase tracking-wider">Opportunities</div>
                        </div>
                        <div className="text-3xl font-black text-emerald-400">
                            {result.executiveSummary.opportunities}
                        </div>
                    </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-700/50 flex items-center justify-between">
                    <div className="text-sm text-slate-400">
                        Confidence Score: <span className="font-bold text-white">{result.confidence}%</span>
                    </div>
                    <div className="text-sm text-slate-400">
                        Credits Used: <span className="font-bold text-white">{result.creditsUsed}</span>
                    </div>
                </div>
            </motion.div>

            {/* Findings Categories */}
            <div className="space-y-6">
                {categories.map((category, index) => {
                    const isExpanded = expandedCategories.has(category.id);
                    const Icon = category.icon;
                    const colorClasses = {
                        red: {
                            bg: 'bg-red-500/10',
                            border: 'border-red-500/20',
                            text: 'text-red-400',
                            hover: 'hover:bg-red-500/20'
                        },
                        green: {
                            bg: 'bg-emerald-500/10',
                            border: 'border-emerald-500/20',
                            text: 'text-emerald-400',
                            hover: 'hover:bg-emerald-500/20'
                        }
                    }[category.color];

                    return (
                        <motion.div
                            key={category.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className={`${colorClasses.bg} border ${colorClasses.border} rounded-2xl overflow-hidden`}
                        >
                            {/* Category Header */}
                            <button
                                onClick={() => toggleCategory(category.id)}
                                className={`w-full px-6 py-4 flex items-center justify-between ${colorClasses.hover} transition-colors`}
                            >
                                <div className="flex items-center gap-3">
                                    <Icon className={`w-6 h-6 ${colorClasses.text}`} />
                                    <h3 className="text-xl font-black text-white">{category.title}</h3>
                                    <div className={`px-3 py-1 rounded-full ${colorClasses.bg} ${colorClasses.text} text-sm font-bold`}>
                                        {category.findings.length}
                                    </div>
                                </div>
                                {isExpanded ? (
                                    <ChevronUp className="w-5 h-5 text-slate-400" />
                                ) : (
                                    <ChevronDown className="w-5 h-5 text-slate-400" />
                                )}
                            </button>

                            {/* Findings List */}
                            <AnimatePresence>
                                {isExpanded && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="p-6 space-y-4">
                                            {category.findings.length === 0 ? (
                                                <div className="text-center py-8 text-slate-400">
                                                    <div className="text-4xl mb-2">✨</div>
                                                    <div className="font-medium">No {category.title.toLowerCase()} found</div>
                                                    <div className="text-sm mt-1">Your data looks good in this area!</div>
                                                </div>
                                            ) : (
                                                category.findings.map((finding) => (
                                                    <FindingCard
                                                        key={finding.id}
                                                        finding={finding}
                                                        onOpenDeepDive={onOpenDeepDive}
                                                    />
                                                ))
                                            )}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
};
