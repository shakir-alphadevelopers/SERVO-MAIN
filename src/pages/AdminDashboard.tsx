import React, { useEffect, useState } from 'react';
import { BarChart, Activity, Users, AlertTriangle, TrendingUp, RefreshCw, Zap, LayoutDashboard, CheckCircle2 } from 'lucide-react';
import { useUserProfile } from '@/hooks/useUserProfile';
import { auth } from '@/services/core/firebase';
import { MetaSyncMonitor } from '@/components/admin/MetaSyncMonitor';

interface AnalyticsData {
    totalEvents: number;
    activeUsers: number;
    errorRate: number;
    avgProcessingTime: number;
    topEvents: Array<{ event: string; count: number }>;
    topFeatures: Array<{ feature: string; count: number }>;
    recentErrors: Array<{ message: string; count: number; timestamp: number }>;
    timeRange: string;
    generatedAt: number;
}

import { isAdminUid } from '@/config/admin';

export const AdminDashboard: React.FC = () => {
    const { profile } = useUserProfile();
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [timeRange, setTimeRange] = useState<'1h' | '24h' | '7d'>('24h');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const isAdmin = isAdminUid(profile?.uid);

    useEffect(() => {
        if (isAdmin) {
            fetchAnalytics();
            const interval = setInterval(fetchAnalytics, 60000); // Refresh every minute
            return () => clearInterval(interval);
        }
    }, [timeRange, isAdmin]);

    const fetchAnalytics = async () => {
        if (!isAdmin) return;

        setLoading(true);
        setError(null);

        try {
            const user = auth.currentUser;
            if (!user) throw new Error('Not authenticated');

            const token = await user.getIdToken();
            const FUNCTIONS_BASE = (import.meta as any).env?.VITE_FUNCTIONS_BASE_URL ||
                "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

            const response = await fetch(`${FUNCTIONS_BASE}/getAdminAnalytics?range=${timeRange}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to fetch analytics');
            }

            const data = await response.json();
            setData(data);
        } catch (err: any) {
            console.error('Failed to fetch analytics', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    // Not admin - show access denied
    if (!isAdmin) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
                <div className="text-center">
                    <AlertTriangle className="w-16 h-16 text-rose-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-black text-slate-900 mb-2">Access Denied</h2>
                    <p className="text-slate-600">This page is only accessible to administrators.</p>
                </div>
            </div>
        );
    }

    if (loading && !data) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="text-center">
                    <Activity className="w-12 h-12 text-indigo-500 animate-pulse mx-auto mb-4" />
                    <p className="text-slate-600 font-medium">Loading analytics...</p>
                </div>
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-8">
                <div className="text-center max-w-md">
                    <AlertTriangle className="w-16 h-16 text-rose-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-black text-slate-900 mb-2">Error Loading Analytics</h2>
                    <p className="text-slate-600 mb-4">{error}</p>
                    <button
                        onClick={fetchAnalytics}
                        className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="min-h-screen bg-slate-50 p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-8 flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 mb-2">
                            Production Analytics
                        </h1>
                        <p className="text-slate-600">
                            Real-time monitoring of Servo usage
                        </p>
                    </div>

                    <button
                        onClick={fetchAnalytics}
                        disabled={loading}
                        className="px-4 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>

                {/* Time Range Selector */}
                <div className="mb-6 flex gap-2">
                    {(['1h', '24h', '7d'] as const).map(range => (
                        <button
                            key={range}
                            onClick={() => setTimeRange(range)}
                            disabled={loading}
                            className={`px-4 py-2 rounded-xl font-bold text-sm transition-colors disabled:opacity-50 ${timeRange === range
                                ? 'bg-indigo-600 text-white'
                                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                                }`}
                        >
                            Last {range}
                        </button>
                    ))}
                </div>

                {/* ✅ NEW: Overview Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                    {/* Total Events */}
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-indigo-50 rounded-xl">
                                <Activity className="w-5 h-5 text-indigo-600" />
                            </div>
                            <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                Total Events
                            </span>
                        </div>
                        <div className="text-3xl font-black text-slate-900">
                            {data.totalEvents.toLocaleString()}
                        </div>
                        <div className="text-xs font-medium text-slate-400 mt-1">
                            Last {timeRange}
                        </div>
                    </div>

                    {/* Active Users */}
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-emerald-50 rounded-xl">
                                <Users className="w-5 h-5 text-emerald-600" />
                            </div>
                            <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                Active Users
                            </span>
                        </div>
                        <div className="text-3xl font-black text-slate-900">
                            {data.activeUsers}
                        </div>
                        <div className="text-xs font-medium text-slate-400 mt-1">
                            Unique users
                        </div>
                    </div>

                    {/* Error Rate */}
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className={`p-2 rounded-xl ${data.errorRate > 5 ? 'bg-rose-50' : 'bg-amber-50'
                                }`}>
                                <AlertTriangle className={`w-5 h-5 ${data.errorRate > 5 ? 'text-rose-600' : 'text-amber-600'
                                    }`} />
                            </div>
                            <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                Error Rate
                            </span>
                        </div>
                        <div className={`text-3xl font-black ${data.errorRate > 5 ? 'text-rose-600' : 'text-slate-900'
                            }`}>
                            {data.errorRate.toFixed(1)}%
                        </div>
                        <div className="text-xs font-medium text-slate-400 mt-1">
                            {data.errorRate > 5 ? 'Needs attention' : 'Healthy'}
                        </div>
                    </div>

                    {/* Avg Processing Time */}
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-purple-50 rounded-xl">
                                <TrendingUp className="w-5 h-5 text-purple-600" />
                            </div>
                            <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                                Avg Response
                            </span>
                        </div>
                        <div className="text-3xl font-black text-slate-900">
                            {data.avgProcessingTime.toFixed(0)}ms
                        </div>
                        <div className="text-xs font-medium text-slate-400 mt-1">
                            Processing time
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Servo Stats */}
                    <div className="lg:col-span-1 space-y-8">
                        {/* Servo Feature Usage (Compact) */}
                        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                            <h3 className="font-black text-slate-900 mb-6 flex items-center gap-2">
                                <Zap className="w-5 h-5 text-indigo-600" />
                                Servo Feature Usage
                            </h3>
                            <div className="space-y-4">
                                {data.topFeatures.length > 0 ? (
                                    data.topFeatures.map((feature, idx) => (
                                        <div key={idx} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                                                <span>{feature.feature}</span>
                                                <span className="text-slate-900">{feature.count}</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-indigo-500 rounded-full"
                                                    style={{ width: `${Math.min(100, (feature.count / data.totalEvents) * 1000)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-sm text-slate-500">No feature usage data yet</p>
                                )}
                            </div>
                        </div>

                        {/* Recent Errors (Compact) */}
                        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
                            <h3 className="font-black text-slate-900 mb-4 flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 text-rose-600" />
                                System Health
                            </h3>
                            <div className="space-y-3">
                                {data.recentErrors.length > 0 ? (
                                    data.recentErrors.slice(0, 3).map((error, idx) => (
                                        <div key={idx} className="p-3 bg-rose-50 rounded-xl border border-rose-100">
                                            <div className="text-[10px] font-black text-rose-900 uppercase tracking-tight truncate">
                                                {error.message}
                                            </div>
                                            <div className="flex items-center justify-between text-[10px] mt-1">
                                                <span className="text-rose-700 font-bold">Count: {error.count}</span>
                                                <span className="text-rose-500">{new Date(error.timestamp).toLocaleTimeString()}</span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="py-2">
                                        <p className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                                            <CheckCircle2 className="w-3 h-3" /> System stable
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Meta API Monitor */}
                    <div className="lg:col-span-2">
                        <MetaSyncMonitor />
                    </div>
                </div>
            </div>
        </div>
    );
};