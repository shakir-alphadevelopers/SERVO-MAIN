import React, { useEffect, useState } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
    Activity,
    RefreshCw,
    Clock,
    Calendar,
    CheckCircle2,
    XCircle,
    Users,
    ShieldCheck,
    Zap,
    TrendingUp
} from 'lucide-react';

interface SyncStats {
    syncs: number;
    apiCalls: number;
    accountsSynced: number;
}

interface RecentSync {
    timestamp: string;
    apiCalls: number;
    duration: number;
    usersCount: number;
    success: boolean;
    accountsSynced: number;
}

interface MetaStats {
    last24h: SyncStats;
    last7d: SyncStats;
    last30d: SyncStats;
    recentSyncs: RecentSync[];
    lastSync: string;
    nextSync: string;
    status: 'active' | 'error' | 'stale';
}

export const MetaSyncMonitor: React.FC = () => {
    const [stats, setStats] = useState<MetaStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadStats = async () => {
        setLoading(true);
        try {
            const functions = getFunctions();
            const getStats = httpsCallable(functions, 'getMetaSyncStats');
            const result = await getStats();
            setStats(result.data as MetaStats);
            setError(null);
        } catch (err: any) {
            console.error('Failed to load stats:', err);
            setError(err.message || 'Failed to fetch Meta stats');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadStats();
        const interval = setInterval(loadStats, 60000);
        return () => clearInterval(interval);
    }, []);

    if (loading && !stats) {
        return (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                    <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-4" />
                    <p className="text-slate-500 font-medium">Crunching Meta stats...</p>
                </div>
            </div>
        );
    }

    if (error && !stats) {
        return (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm min-h-[400px] flex items-center justify-center">
                <div className="text-center max-w-sm">
                    <XCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                    <h3 className="text-lg font-black text-slate-900 mb-2">Sync Monitor Error</h3>
                    <p className="text-slate-500 mb-6">{error}</p>
                    <button
                        onClick={loadStats}
                        className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!stats) return null;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="w-6 h-6 text-indigo-600" />
                        Meta API Usage Monitor
                    </h2>
                    <p className="text-slate-500 text-sm">Real-time status of scheduled background syncs</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${stats.status === 'active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                            stats.status === 'stale' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                                'bg-rose-50 text-rose-700 border border-rose-100'
                        }`}>
                        <div className={`w-2 h-2 rounded-full ${stats.status === 'active' ? 'bg-emerald-500 animate-pulse' :
                                stats.status === 'stale' ? 'bg-amber-500' :
                                    'bg-rose-500'
                            }`} />
                        {stats.status === 'active' ? 'SYSTEM ACTIVE' :
                            stats.status === 'stale' ? 'SYSTEM STALE' : 'SYSTEM ERROR'}
                    </div>
                    <button
                        onClick={loadStats}
                        disabled={loading}
                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard
                    label="Last 24 Hours"
                    value={`${stats.last24h.apiCalls} calls`}
                    sub={`${stats.last24h.syncs} cycles • ${stats.last24h.accountsSynced} accounts`}
                    icon={<Clock className="w-5 h-5 text-indigo-600" />}
                    color="bg-indigo-50"
                />
                <StatCard
                    label="Last 7 Days"
                    value={`${stats.last7d.apiCalls} calls`}
                    sub={`${stats.last7d.syncs} cycles • ${stats.last7d.accountsSynced} accounts`}
                    icon={<Calendar className="w-5 h-5 text-emerald-600" />}
                    color="bg-emerald-50"
                />
                <StatCard
                    label="Last 30 Days"
                    value={`${stats.last30d.apiCalls} calls`}
                    sub={`${stats.last30d.syncs} cycles • ${stats.last30d.accountsSynced} accounts`}
                    icon={<TrendingUp className="w-5 h-5 text-amber-600" />}
                    color="bg-amber-50"
                />
            </div>

            {/* Sync Schedule Info */}
            <div className="bg-slate-900 rounded-2xl p-6 text-white flex flex-wrap gap-8">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/10 rounded-xl">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-white/50 uppercase tracking-wider">Last successful Sync</div>
                        <div className="font-bold">{stats.lastSync ? new Date(stats.lastSync).toLocaleString() : 'Never'}</div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/10 rounded-xl">
                        <Activity className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-white/50 uppercase tracking-wider">Next scheduled cycle</div>
                        <div className="font-bold">{new Date(stats.nextSync).toLocaleString()}</div>
                    </div>
                </div>
            </div>

            {/* Recent Syncs Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-black text-slate-900 flex items-center gap-2">
                        <Zap className="w-5 h-5 text-amber-500" />
                        Recent Sync History
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">Time</th>
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">Accounts</th>
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">API Calls</th>
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">Duration</th>
                                <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-wider">Users</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {stats.recentSyncs.map((sync, i) => (
                                <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="text-sm font-bold text-slate-700">
                                            {new Date(sync.timestamp).toLocaleTimeString()}
                                        </div>
                                        <div className="text-[10px] text-slate-400">
                                            {new Date(sync.timestamp).toLocaleDateString()}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {sync.success ? (
                                            <span className="inline-flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg text-xs font-bold">
                                                <CheckCircle2 className="w-3 h-3" /> Success
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg text-xs font-bold">
                                                <XCircle className="w-3 h-3" /> Failed
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-sm font-bold text-slate-900">
                                        {sync.accountsSynced || 0}
                                    </td>
                                    <td className="px-6 py-4 text-sm font-black text-slate-900 text-indigo-600">
                                        {sync.apiCalls}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-slate-500">
                                        {(sync.duration / 1000).toFixed(1)}s
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-1 text-sm font-medium text-slate-600">
                                            <Users className="w-3.5 h-3.5" />
                                            {sync.usersCount}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const StatCard: React.FC<{ label: string; value: string; sub: string; icon: React.ReactNode; color: string }> = ({ label, value, sub, icon, color }) => (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
            <div className={`p-2 ${color} rounded-xl`}>
                {icon}
            </div>
            <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                {label}
            </span>
        </div>
        <div className="text-3xl font-black text-slate-900 mb-1">
            {value}
        </div>
        <div className="text-xs font-medium text-slate-400">
            {sub}
        </div>
    </div>
);
