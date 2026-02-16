import { AuditStatus } from '@/types';
import { Loader2, CheckCircle2, Clock } from 'lucide-react';
import { motion } from 'framer-motion';

interface PILoadingStateProps {
    status: AuditStatus;
}

const STEPS = [
    { id: 'quality', label: 'Checking data quality', icon: '📊' },
    { id: 'anomalies', label: 'Finding anomalies', icon: '🔍' },
    { id: 'patterns', label: 'Identifying patterns', icon: '📈' },
    { id: 'insights', label: 'Generating insights', icon: '💡' }
];

export const PILoadingState: React.FC<PILoadingStateProps> = ({ status }) => {
    const currentStepIndex = Math.floor((status.progress / 100) * STEPS.length);

    return (
        <div className="max-w-3xl mx-auto">
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl p-12 shadow-2xl"
            >
                {/* Progress Circle */}
                <div className="flex justify-center mb-8">
                    <div className="relative">
                        <svg className="w-32 h-32 transform -rotate-90">
                            <circle
                                cx="64"
                                cy="64"
                                r="56"
                                stroke="currentColor"
                                strokeWidth="8"
                                fill="none"
                                className="text-slate-800"
                            />
                            <motion.circle
                                cx="64"
                                cy="64"
                                r="56"
                                stroke="currentColor"
                                strokeWidth="8"
                                fill="none"
                                strokeLinecap="round"
                                className="text-indigo-500"
                                initial={{ strokeDasharray: '0 352' }}
                                animate={{ strokeDasharray: `${(status.progress / 100) * 352} 352` }}
                                transition={{ duration: 0.5 }}
                            />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <div className="text-center">
                                <div className="text-3xl font-black text-white">{status.progress}%</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Current Step */}
                <div className="text-center mb-8">
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                        <h3 className="text-xl font-bold text-white">{status.currentStep}</h3>
                    </div>
                    <div className="flex items-center justify-center gap-2 text-slate-400">
                        <Clock className="w-4 h-4" />
                        <span className="text-sm">
                            Estimated time remaining: ~{Math.ceil(status.estimatedTime / 60)} minutes
                        </span>
                    </div>
                </div>

                {/* Step Progress */}
                <div className="space-y-4">
                    {STEPS.map((step, index) => {
                        const isComplete = index < currentStepIndex;
                        const isCurrent = index === currentStepIndex;
                        const isPending = index > currentStepIndex;

                        return (
                            <motion.div
                                key={step.id}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: index * 0.1 }}
                                className={`flex items-center gap-4 p-4 rounded-xl transition-all ${isCurrent
                                    ? 'bg-indigo-500/10 border border-indigo-500/20'
                                    : isComplete
                                        ? 'bg-emerald-500/10 border border-emerald-500/20'
                                        : 'bg-slate-800/50 border border-slate-700/50'
                                    }`}
                            >
                                <div className="text-2xl">{step.icon}</div>
                                <div className="flex-1">
                                    <div className={`font-bold ${isCurrent ? 'text-indigo-300' : isComplete ? 'text-emerald-300' : 'text-slate-400'
                                        }`}>
                                        {step.label}
                                    </div>
                                </div>
                                {isComplete && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                                {isCurrent && <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />}
                                {isPending && <div className="w-5 h-5 rounded-full border-2 border-slate-600" />}
                            </motion.div>
                        );
                    })}
                </div>

                {/* Skeleton Preview */}
                <div className="mt-8 pt-8 border-t border-slate-800">
                    <div className="text-xs text-slate-500 uppercase tracking-wider mb-4 text-center">
                        Preparing Results...
                    </div>
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="h-20 bg-slate-800/50 rounded-xl animate-pulse" />
                        ))}
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
