
import React, { useState, useEffect } from 'react';
import { SuggestedAction, KeyMetrics, ActionExperiment, ActionChangePreview } from '@/types';
import { Play, AlertTriangle, TrendingUp, CheckCircle2, ArrowRight, Zap, Microscope, Clock, ShieldAlert, X, Copy, Sparkles, Users, History, Activity, AlertCircle, ArrowRightCircle, Target, Layers, Rocket, Loader2, Lock } from 'lucide-react';
import { startExperiment, getExperiments } from '@/services/core/learningService';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import "@/styles/liquid-glass.css";

interface ActionCenterProps {
    actions: SuggestedAction[];
    metrics: KeyMetrics;
    onExecute: (action: SuggestedAction) => Promise<boolean>;
    onVerify: (action: SuggestedAction) => Promise<SuggestedAction>; // Callback for Live Data Fetch
}

// --- SUB-COMPONENT: FORECAST CHART (Module 4) ---
const ForecastChart: React.FC<{ forecast?: SuggestedAction['forecast'] }> = ({ forecast }) => {
    if (!forecast || !forecast.data_points) return <div className="h-24 bg-slate-50 rounded-xl flex items-center justify-center text-[10px] text-slate-400">Forecast Unavailable</div>;

    return (
        <div className="h-32 w-full mt-4 bg-white/50 rounded-xl border border-slate-100 p-2">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecast.data_points}>
                    <defs>
                        <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <XAxis dataKey="day" hide />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Tooltip
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '10px' }}
                        formatter={(val: number) => val.toFixed(2)}
                        labelFormatter={(label) => `Day +${label}`}
                    />
                    {/* Uncertainty Band */}
                    <Area type="monotone" dataKey="uncertainty_upper" stroke="none" fill="#e0e7ff" fillOpacity={0.3} />
                    <Area type="monotone" dataKey="uncertainty_lower" stroke="none" fill="#fff" fillOpacity={1} />

                    {/* Main Line */}
                    <Area type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={2} fill="url(#colorVal)" />
                    <ReferenceLine x={0} stroke="#cbd5e1" strokeDasharray="3 3" />
                </AreaChart>
            </ResponsiveContainer>
            <div className="flex justify-between px-2 text-[8px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                <span>Today</span>
                <span>{forecast.timeline_days}d Forecast</span>
            </div>
        </div>
    );
};

// --- SUB-COMPONENT: DIFF PREVIEW (Module 3 - VERIFIED) ---
const ChangePreview: React.FC<{ action: SuggestedAction; onVerify: (a: SuggestedAction) => Promise<SuggestedAction> }> = ({ action, onVerify }) => {
    const [verifiedPreview, setVerifiedPreview] = useState<ActionChangePreview[] | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        // Fetch Live Data when component mounts
        const fetchLive = async () => {
            setIsLoading(true);
            try {
                const verifiedAction = await onVerify(action);
                setVerifiedPreview(verifiedAction.change_preview);
            } catch (e) {
                console.error("Live verify failed", e);
            } finally {
                setIsLoading(false);
            }
        };
        fetchLive();
    }, [action.id]); // Only re-run if ID changes

    if (isLoading) {
        return (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 mt-4 flex items-center justify-center gap-3">
                <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Verifying with Live Meta API...</span>
            </div>
        );
    }

    if (!verifiedPreview || verifiedPreview.length === 0) return null;

    return (
        <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden mt-4">
            <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 text-[9px] font-black text-slate-500 uppercase tracking-widest flex justify-between">
                <span className="flex items-center gap-2"><Lock className="w-3 h-3 text-emerald-500" /> Live Data Verified</span>
                <span>Change Impact</span>
            </div>
            <div className="divide-y divide-slate-100">
                {verifiedPreview.map((cp, idx) => (
                    <div key={idx} className="px-4 py-3 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700">{cp.metric}</span>
                        <div className="flex items-center gap-3">
                            <span className="text-slate-400 line-through decoration-rose-400 decoration-2">{cp.current}</span>
                            <ArrowRight className="w-3 h-3 text-slate-300" />
                            <span className="font-black text-indigo-700">{cp.proposed}</span>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black ${cp.diff.includes('+') ? 'bg-emerald-100 text-emerald-700' : cp.diff === 'OFF' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600'}`}>
                                {cp.diff}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export const ActionCenter: React.FC<ActionCenterProps> = ({ actions, metrics, onExecute, onVerify }) => {
    const [activeTab, setActiveTab] = useState<'OPPORTUNITIES' | 'EXPERIMENTS'>('OPPORTUNITIES');
    const [queue, setQueue] = useState<string[]>([]);
    const [experiments, setExperiments] = useState<ActionExperiment[]>([]);
    const [isExecutingQueue, setIsExecutingQueue] = useState(false);
    const [showQueueModal, setShowQueueModal] = useState(false);

    useEffect(() => {
        getExperiments().then(res => setExperiments(res.experiments));
    }, []);

    const sortedActions = [...actions].sort((a, b) => b.impact_score - a.impact_score);
    const queuedActions = sortedActions.filter(a => queue.includes(a.id));

    const toggleQueue = (id: string) => {
        setQueue(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const handleBatchExecution = async () => {
        setIsExecutingQueue(true);
        for (const action of queuedActions) {
            try {
                const success = await onExecute(action);
                if (success) {
                    await startExperiment({
                        actionType: action.type,
                        action: action,
                        metricsBefore: metrics
                    });
                }
            } catch (e) {
                console.error(`Failed to execute ${action.id}`, e);
            }
        }

        const { experiments: newExperiments } = await getExperiments();
        setExperiments(newExperiments);

        setQueue([]);
        setShowQueueModal(false);
        setIsExecutingQueue(false);
        setActiveTab('EXPERIMENTS');
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">

            {/* Header & Tabs */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-6">
                <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-1">Action Center</h2>
                    <p className="text-sm font-medium text-slate-500">Execution Hub • {experiments.filter(e => e.status === 'MONITORING').length} Active Simulations</p>
                </div>
                <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
                    <button
                        onClick={() => setActiveTab('OPPORTUNITIES')}
                        className={`px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'OPPORTUNITIES' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Opportunities ({actions.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('EXPERIMENTS')}
                        className={`px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'EXPERIMENTS' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                        Experiments ({experiments.length})
                    </button>
                </div>
            </div>

            {/* --- TAB: OPPORTUNITIES --- */}
            {activeTab === 'OPPORTUNITIES' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Action List */}
                    <div className="lg:col-span-2 space-y-6">
                        {sortedActions.map((action) => {
                            const isQueued = queue.includes(action.id);
                            return (
                                <div key={action.id} className={`group liquid-glass-premium border rounded-[2rem] p-6 transition-all hover:shadow-xl relative overflow-hidden hover-lift ${isQueued ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-white/20'}`}>
                                    {/* Priority Strip */}
                                    <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${action.priority_level === 'P0' ? 'bg-rose-500' : action.priority_level === 'P1' ? 'bg-amber-500' : 'bg-emerald-500'}`} />

                                    <div className="pl-5">
                                        {/* Header Row */}
                                        <div className="flex justify-between items-start mb-4">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest ${action.priority_level === 'P0' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500'
                                                        }`}>
                                                        {action.priority_level} Priority
                                                    </span>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase">{action.type.replace(/_/g, ' ')} • {action.level}</span>
                                                </div>
                                                <h3 className="text-lg font-black text-slate-900 leading-tight">{action.entity_name}</h3>
                                            </div>
                                            <div className="text-right">
                                                <span className="block text-2xl font-black text-indigo-600">{action.impact_score}</span>
                                                <span className="text-[8px] font-black text-slate-300 uppercase tracking-widest">Impact</span>
                                            </div>
                                        </div>

                                        {/* Body */}
                                        <p className="text-sm font-medium text-slate-600 leading-relaxed mb-4">{action.summary}</p>

                                        <div className="flex flex-wrap gap-4 text-[10px] font-bold text-slate-500 mb-4">
                                            <span className="flex items-center gap-1"><AlertCircle className="w-3 h-3 text-amber-500" /> Risk: {action.risk_description}</span>
                                            <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-indigo-500" /> Monitor: {action.monitoring_window_days || 3} Days (Fixed MVP)</span>
                                            <span className="flex items-center gap-1"><Target className="w-3 h-3 text-emerald-500" /> Goal: {action.success_kpi}</span>
                                        </div>

                                        {/* Module 3: Change Preview (Verified) */}
                                        <ChangePreview action={action} onVerify={onVerify} />

                                        {/* Module 4: Forecast */}
                                        {action.forecast && (
                                            <div className="mt-4 pt-4 border-t border-slate-100">
                                                <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-slate-400 mb-2">
                                                    <span>Projected Outcome</span>
                                                    <span className={action.forecast.expected_direction === 'INCREASE' ? 'text-emerald-500' : 'text-indigo-500'}>
                                                        {action.forecast.expected_direction} {action.forecast.metric}
                                                    </span>
                                                </div>
                                                <ForecastChart forecast={action.forecast} />
                                            </div>
                                        )}

                                        {/* Action Footer */}
                                        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                                            <button
                                                onClick={() => toggleQueue(action.id)}
                                                className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-all ${isQueued ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                                                    }`}
                                            >
                                                {isQueued ? <CheckCircle2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                                                {isQueued ? 'Added to Plan' : 'Plan Action'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Queue Sidebar (Module 5) */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-8 bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/10">
                            <div className="absolute top-0 right-0 p-6 opacity-10">
                                <Layers className="w-32 h-32" />
                            </div>

                            <div className="relative z-10">
                                <h3 className="text-xl font-black mb-6 flex items-center gap-3">
                                    <Activity className="w-5 h-5 text-indigo-400" /> Planned Queue
                                </h3>

                                {queue.length === 0 ? (
                                    <div className="text-center py-10 border-2 border-dashed border-white/10 rounded-2xl">
                                        <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Queue Empty</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4 mb-8">
                                        {queuedActions.map(a => (
                                            <div key={a.id} className="bg-white/10 p-4 rounded-xl flex justify-between items-center backdrop-blur-sm border border-white/5">
                                                <div className="truncate pr-2">
                                                    <div className="text-[10px] font-black text-indigo-300 uppercase">{a.type}</div>
                                                    <div className="text-xs font-bold truncate">{a.entity_name}</div>
                                                </div>
                                                <button onClick={() => toggleQueue(a.id)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="space-y-4">
                                    <div className="flex justify-between text-xs font-medium text-slate-400 border-t border-white/10 pt-4">
                                        <span>Actions</span>
                                        <span className="text-white font-bold">{queue.length}</span>
                                    </div>
                                    <div className="flex justify-between text-xs font-medium text-slate-400 pb-4 border-b border-white/10">
                                        <span>Mode</span>
                                        <span className="text-amber-400 font-bold">Simulation Only</span>
                                    </div>
                                    <button
                                        disabled={queue.length === 0}
                                        onClick={() => setShowQueueModal(true)}
                                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl uppercase tracking-widest text-xs transition-all shadow-lg shadow-indigo-900/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        Review & Simulate <ArrowRightCircle className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* --- TAB: EXPERIMENTS (Module 7) --- */}
            {activeTab === 'EXPERIMENTS' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {experiments.map(exp => (
                        <div key={exp.id} className="liquid-glass-premium border border-white/20 p-6 rounded-[2rem] shadow-sm flex flex-col justify-between hover-lift">
                            <div className="space-y-4">
                                <div className="flex justify-between items-start">
                                    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${exp.status === 'MONITORING' ? 'bg-amber-100 text-amber-700' :
                                        exp.status === 'COMPLETED' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-700'
                                        }`}>
                                        {exp.status} (SIM)
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono">{new Date(exp.timestamp).toLocaleDateString()}</span>
                                </div>
                                <div>
                                    <h4 className="font-black text-slate-900 leading-tight mb-1">{exp.action.entity_name}</h4>
                                    <p className="text-xs text-slate-500 font-medium line-clamp-2">{exp.action.summary}</p>
                                </div>

                                <div className="bg-slate-50 p-3 rounded-xl grid grid-cols-2 gap-4 border border-slate-100">
                                    <div>
                                        <span className="text-[8px] font-black text-slate-400 uppercase block">Baseline CPA</span>
                                        <span className="text-sm font-bold text-slate-700">€{exp.snapshot_before.cpa.toFixed(2)}</span>
                                    </div>
                                    <div>
                                        <span className="text-[8px] font-black text-slate-400 uppercase block">Target KPI</span>
                                        <span className="text-sm font-bold text-indigo-600">{exp.action.success_kpi}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-[10px] font-bold text-slate-400">
                                <Microscope className="w-3 h-3" /> Learning Phase Active (3 Days)
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* --- QUEUE CONFIRMATION MODAL --- */}
            {showQueueModal && (
                <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="liquid-glass-premium rounded-[2.5rem] p-10 max-w-lg w-full shadow-2xl relative border border-white/20">
                        <h3 className="text-2xl font-black text-slate-900 mb-2">Confirm Simulation</h3>
                        <p className="text-slate-500 font-medium mb-8">You are about to log {queue.length} planned actions. No changes will be applied to your live ad account.</p>

                        <div className="space-y-3 mb-8 max-h-[300px] overflow-y-auto custom-scrollbar">
                            {queuedActions.map(a => (
                                <div key={a.id} className="flex items-center gap-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <div className={`p-2 rounded-lg ${a.priority_level === 'P0' ? 'bg-rose-100 text-rose-600' : 'bg-slate-200 text-slate-600'}`}>
                                        <Zap className="w-4 h-4" />
                                    </div>
                                    <div className="text-xs font-bold text-slate-700">
                                        {a.type.replace(/_/g, ' ')}: {a.entity_name}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-4">
                            <button onClick={() => setShowQueueModal(false)} className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-500 font-black rounded-2xl uppercase tracking-widest text-xs transition-all">Cancel</button>
                            <button onClick={handleBatchExecution} disabled={isExecutingQueue} className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-2xl uppercase tracking-widest text-xs transition-all shadow-xl flex items-center justify-center gap-2">
                                {isExecutingQueue ? <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" /> : <Rocket className="w-4 h-4" />}
                                {isExecutingQueue ? 'Simulating...' : 'Simulate Plan'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
