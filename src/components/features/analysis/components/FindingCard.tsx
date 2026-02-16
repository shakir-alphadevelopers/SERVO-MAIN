import { Finding } from '@/types';
import { MessageCircle, TrendingUp, TrendingDown, Minus, Signal } from 'lucide-react';
import { motion } from 'framer-motion';

interface FindingCardProps {
    finding: Finding;
    onOpenDeepDive: (finding: Finding) => void;
}

export const FindingCard: React.FC<FindingCardProps> = ({ finding, onOpenDeepDive }) => {
    const getSeverityColor = (severity: string) => {
        switch (severity) {
            case 'Critical':
                return 'bg-red-500/20 text-red-300 border-red-500/30';
            case 'High':
                return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
            case 'Medium':
                return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30';
            case 'Low':
                return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
            default:
                return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
        }
    };

    const getImpactIcon = (impact: string) => {
        switch (impact) {
            case 'HIGH':
                return <TrendingUp className="w-4 h-4" />;
            case 'MEDIUM':
                return <Minus className="w-4 h-4" />;
            case 'LOW':
                return <TrendingDown className="w-4 h-4" />;
            default:
                return <Minus className="w-4 h-4" />;
        }
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-900/50 backdrop-blur-sm border border-slate-700 rounded-xl p-6 hover:border-slate-600 transition-all hover:shadow-lg"
        >
            {/* Header */}
            <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                    <h4 className="text-lg font-bold text-white mb-2">{finding.title}</h4>
                    <p className="text-sm text-slate-300 leading-relaxed">{finding.summary}</p>
                </div>
            </div>

            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
                <div className={`px-3 py-1 rounded-full text-xs font-bold border ${getSeverityColor(finding.severity)}`}>
                    {finding.severity}
                </div>
                <div className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                    <Signal className="w-3 h-3" />
                    {finding.confidence}% Confidence
                </div>
                <div className="px-3 py-1 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                    {getImpactIcon(finding.impact)}
                    {finding.impact} Impact
                </div>
            </div>

            {/* Key Metrics */}
            {finding.keyMetrics && finding.keyMetrics.length > 0 && (
                <div className="mb-4 p-4 bg-slate-800/50 rounded-lg">
                    <div className="text-xs text-slate-400 uppercase tracking-wider mb-3 font-bold">Key Metrics</div>
                    <div className="grid grid-cols-2 gap-3">
                        {finding.keyMetrics.map((metric, index) => (
                            <div key={index}>
                                <div className="text-xs text-slate-400">{metric.label}</div>
                                <div className="text-lg font-bold text-white flex items-baseline gap-2">
                                    {metric.value}
                                    {metric.change && (
                                        <span className={`text-xs ${metric.change.startsWith('+') ? 'text-emerald-400' : 'text-red-400'
                                            }`}>
                                            {metric.change}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Data Context */}
            {finding.dataContext && (
                <div className="mb-4 text-xs text-slate-500 flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-slate-600" />
                    {finding.dataContext}
                </div>
            )}

            {/* Suggested Questions */}
            {finding.suggestedQuestions && finding.suggestedQuestions.length > 0 && (
                <div className="mb-4">
                    <div className="text-xs text-slate-400 uppercase tracking-wider mb-2 font-bold">
                        Suggested Questions
                    </div>
                    <div className="space-y-2">
                        {finding.suggestedQuestions.slice(0, 3).map((question, index) => (
                            <button
                                key={index}
                                onClick={() => onOpenDeepDive(finding)}
                                className="w-full text-left px-3 py-2 bg-slate-800/50 hover:bg-slate-700/50 rounded-lg text-sm text-slate-300 hover:text-white transition-colors flex items-start gap-2"
                            >
                                <span className="text-indigo-400 flex-shrink-0">•</span>
                                <span>{question}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
                <button
                    onClick={() => onOpenDeepDive(finding)}
                    className="flex-1 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                    <MessageCircle className="w-4 h-4" />
                    Ask Questions
                </button>
            </div>
        </motion.div>
    );
};
