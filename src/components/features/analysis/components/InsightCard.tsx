import React from 'react';
import { DeepInsight } from '@/types';
import { motion } from 'framer-motion';
import { Zap, AlertTriangle, Lightbulb, ArrowUpRight } from 'lucide-react';

interface InsightCardProps {
    insight: DeepInsight;
    onClick: () => void;
    index: number;
}

export const InsightCard: React.FC<InsightCardProps> = ({ insight, onClick, index }) => {
    const typeConfig = {
        DRIVER: {
            color: 'bg-emerald-50 text-emerald-700 border-emerald-100',
            icon: <Zap className="w-3 h-3 text-emerald-500" />,
            label: 'Performance Driver',
            pill: 'bg-emerald-100 text-emerald-700'
        },
        RISK: {
            color: 'bg-amber-50 text-amber-700 border-amber-100',
            icon: <AlertTriangle className="w-3 h-3 text-amber-500" />,
            label: 'Watch-out',
            pill: 'bg-amber-100 text-amber-700'
        },
        OPPORTUNITY: {
            color: 'bg-indigo-50 text-indigo-700 border-indigo-100',
            icon: <Lightbulb className="w-3 h-3 text-indigo-500" />,
            label: 'Strategic Action',
            pill: 'bg-indigo-100 text-indigo-700'
        }
    };

    const config = typeConfig[insight.insightType] || typeConfig.OPPORTUNITY;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            onClick={onClick}
            className="group bg-white rounded-3xl p-6 border border-slate-100 shadow-sm hover:shadow-lg hover:border-indigo-100 cursor-pointer transition-all duration-300 relative overflow-hidden"
        >
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${insight.insightType === 'DRIVER' ? 'bg-emerald-500' :
                        insight.insightType === 'RISK' ? 'bg-amber-500' : 'bg-indigo-500'
                        }`}></span>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {insight.confidence} Confidence
                    </span>
                </div>
                <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowUpRight className="w-4 h-4 text-slate-300" />
                </div>
            </div>

            <h3 className="text-lg font-bold text-slate-900 mb-3 leading-snug group-hover:text-indigo-600 transition-colors">
                {insight.title}
            </h3>

            <p className="text-sm text-slate-500 line-clamp-3 mb-6 leading-relaxed">
                {insight.observation}
            </p>

            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold ${config.pill}`}>
                {config.icon}
                {insight.projectedImpact || 'Impact Pending'}
            </div>
        </motion.div>
    );
};
