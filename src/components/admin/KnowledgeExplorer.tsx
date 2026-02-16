// src/components/admin/KnowledgeExplorer.tsx
// Admin dashboard for AI knowledge curation

import React, { useState, useEffect, useCallback } from 'react';
import {
    Brain, Trash2, RefreshCw, AlertTriangle,
    Globe, Archive, Search, Filter, ChevronDown,
    CheckCircle2, XCircle, Sparkles, Clock
} from 'lucide-react';
import { auth } from '../../services/core/firebase';

const BASE_URL = (import.meta as any).env.VITE_FUNCTIONS_BASE_URL ||
    'https://us-central1-gen-lang-client-0164773555.cloudfunctions.net';

interface Memory {
    id: string;
    userId: string;
    category: string;
    content: string;
    importance: number;
    accessCount: number;
    lastAccessedAt: string | null;
    createdAt: string | null;
    isStale: boolean;
}

interface MemoryStats {
    totalMemories: number;
    byCategory: Record<string, number>;
    staleCount: number;
    avgImportance: number;
    avgAccessCount: number;
    uniqueUsers: number;
}

interface Conflict {
    memory1: { id: string; content: string; createdAt: string };
    memory2: { id: string; content: string; createdAt: string };
    similarity: number;
}

export const KnowledgeExplorer: React.FC<{ language?: 'ENG' | 'LV' }> = ({ language = 'ENG' }) => {
    const [memories, setMemories] = useState<Memory[]>([]);
    const [stats, setStats] = useState<MemoryStats | null>(null);
    const [conflicts, setConflicts] = useState<Conflict[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selectedMemories, setSelectedMemories] = useState<Set<string>>(new Set());

    // Filters
    const [categoryFilter, setCategoryFilter] = useState<string>('');
    const [staleOnly, setStaleOnly] = useState(false);
    const [searchUserId, setSearchUserId] = useState('');

    const isLV = language === 'LV';

    const t = {
        title: isLV ? 'Zināšanu Pārvaldnieks' : 'Knowledge Explorer',
        stats: isLV ? 'Statistika' : 'Statistics',
        memories: isLV ? 'Atmiņas' : 'Memories',
        conflicts: isLV ? 'Konflikti' : 'Conflicts',
        stale: isLV ? 'Novecojušas' : 'Stale',
        prune: isLV ? 'Tīrīt Vecās' : 'Prune Stale',
        promote: isLV ? 'Pārcelt uz Globālo' : 'Promote to Global',
        delete: isLV ? 'Dzēst' : 'Delete',
        refresh: isLV ? 'Atjaunot' : 'Refresh',
        category: isLV ? 'Kategorija' : 'Category',
        importance: isLV ? 'Svarīgums' : 'Importance',
        accesses: isLV ? 'Piekļuves' : 'Accesses',
        users: isLV ? 'Lietotāji' : 'Users',
        noData: isLV ? 'Nav datu' : 'No data',
        keepNewer: isLV ? 'Paturēt Jaunāko' : 'Keep Newer',
    };

    const fetchAuthHeaders = async () => {
        const user = auth.currentUser;
        if (!user) throw new Error('Not authenticated');
        const token = await user.getIdToken();
        return { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };
    };

    const fetchStats = useCallback(async () => {
        try {
            const headers = await fetchAuthHeaders();
            const res = await fetch(`${BASE_URL}/adminGetStats`, { headers });
            if (!res.ok) throw new Error('Failed to fetch stats');
            setStats(await res.json());
        } catch (e: any) {
            setError(e.message);
        }
    }, []);

    const fetchMemories = useCallback(async () => {
        setLoading(true);
        try {
            const headers = await fetchAuthHeaders();
            const params = new URLSearchParams();
            if (categoryFilter) params.set('category', categoryFilter);
            if (staleOnly) params.set('staleOnly', 'true');
            if (searchUserId) params.set('userId', searchUserId);

            const res = await fetch(`${BASE_URL}/adminListMemories?${params}`, { headers });
            if (!res.ok) throw new Error('Failed to fetch memories');
            const data = await res.json();
            setMemories(data.memories || []);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [categoryFilter, staleOnly, searchUserId]);

    const handlePrune = async () => {
        if (!confirm(isLV ? 'Vai dzēst novecojušās atmiņas?' : 'Prune stale memories?')) return;
        try {
            setLoading(true);
            const headers = await fetchAuthHeaders();
            const res = await fetch(`${BASE_URL}/adminTriggerPrune`, { method: 'POST', headers });
            const data = await res.json();
            alert(`Archived ${data.archived} memories`);
            fetchMemories();
            fetchStats();
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (ids: string[]) => {
        if (!confirm(isLV ? 'Vai dzēst izvēlētās atmiņas?' : 'Delete selected memories?')) return;
        try {
            const headers = await fetchAuthHeaders();
            await fetch(`${BASE_URL}/adminDeleteMemories`, {
                method: 'DELETE',
                headers,
                body: JSON.stringify({ memoryIds: ids, reason: 'admin_ui' }),
            });
            setSelectedMemories(new Set());
            fetchMemories();
            fetchStats();
        } catch (e: any) {
            setError(e.message);
        }
    };

    const handlePromote = async (memoryId: string) => {
        if (!confirm(isLV ? 'Pārcelt uz globālo zināšanu bāzi?' : 'Promote to global knowledge?')) return;
        try {
            const headers = await fetchAuthHeaders();
            await fetch(`${BASE_URL}/adminPromoteToGlobal`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ memoryId }),
            });
            fetchMemories();
        } catch (e: any) {
            setError(e.message);
        }
    };

    useEffect(() => {
        fetchStats();
        fetchMemories();
    }, [fetchStats, fetchMemories]);

    const toggleSelect = (id: string) => {
        setSelectedMemories(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const getCategoryColor = (cat: string) => {
        const colors: Record<string, string> = {
            correction: 'bg-rose-100 text-rose-700',
            insight: 'bg-amber-100 text-amber-700',
            pattern: 'bg-purple-100 text-purple-700',
            style_preference: 'bg-sky-100 text-sky-700',
            business_context: 'bg-emerald-100 text-emerald-700',
        };
        return colors[cat] || 'bg-slate-100 text-slate-700';
    };

    return (
        <div className="min-h-screen bg-slate-50 p-8">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center">
                            <Brain className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-slate-900">{t.title}</h1>
                            <p className="text-slate-500 text-sm">Admin Panel</p>
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={() => { fetchStats(); fetchMemories(); }}
                            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 font-medium text-sm"
                        >
                            <RefreshCw className="w-4 h-4" />
                            {t.refresh}
                        </button>
                        <button
                            onClick={handlePrune}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-xl hover:bg-amber-600 font-medium text-sm"
                        >
                            <Archive className="w-4 h-4" />
                            {t.prune}
                        </button>
                    </div>
                </div>

                {/* Stats Cards */}
                {stats && (
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-8">
                        <StatCard icon={<Brain />} label={t.memories} value={stats.totalMemories} />
                        <StatCard icon={<Clock />} label={t.stale} value={stats.staleCount} variant="warning" />
                        <StatCard icon={<Sparkles />} label={t.importance} value={stats.avgImportance.toFixed(2)} />
                        <StatCard icon={<Globe />} label={t.users} value={stats.uniqueUsers} />
                        {Object.entries(stats.byCategory).slice(0, 2).map(([cat, count]) => (
                            <StatCard key={cat} label={cat} value={count} />
                        ))}
                    </div>
                )}

                {/* Filters */}
                <div className="bg-white rounded-2xl p-4 mb-6 flex flex-wrap gap-4 items-center">
                    <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 text-slate-400" />
                        <select
                            value={categoryFilter}
                            onChange={e => setCategoryFilter(e.target.value)}
                            className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                        >
                            <option value="">{t.category}: All</option>
                            <option value="correction">Correction</option>
                            <option value="insight">Insight</option>
                            <option value="pattern">Pattern</option>
                            <option value="style_preference">Style</option>
                            <option value="business_context">Business</option>
                        </select>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={staleOnly}
                            onChange={e => setStaleOnly(e.target.checked)}
                            className="w-4 h-4 rounded"
                        />
                        <span className="text-sm text-slate-600">{t.stale} only</span>
                    </label>

                    <input
                        type="text"
                        placeholder="User ID..."
                        value={searchUserId}
                        onChange={e => setSearchUserId(e.target.value)}
                        className="border border-slate-200 rounded-lg px-3 py-2 text-sm w-48"
                    />

                    {selectedMemories.size > 0 && (
                        <button
                            onClick={() => handleDelete([...selectedMemories])}
                            className="ml-auto flex items-center gap-2 px-4 py-2 bg-rose-500 text-white rounded-xl text-sm font-medium"
                        >
                            <Trash2 className="w-4 h-4" />
                            {t.delete} ({selectedMemories.size})
                        </button>
                    )}
                </div>

                {/* Memories Table */}
                <div className="bg-white rounded-2xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="p-3 w-10"></th>
                                    <th className="p-3 text-left text-xs font-bold text-slate-500 uppercase">{t.category}</th>
                                    <th className="p-3 text-left text-xs font-bold text-slate-500 uppercase">Content</th>
                                    <th className="p-3 text-center text-xs font-bold text-slate-500 uppercase">{t.importance}</th>
                                    <th className="p-3 text-center text-xs font-bold text-slate-500 uppercase">{t.accesses}</th>
                                    <th className="p-3 text-center text-xs font-bold text-slate-500 uppercase">Status</th>
                                    <th className="p-3 w-20"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading...</td></tr>
                                ) : memories.length === 0 ? (
                                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">{t.noData}</td></tr>
                                ) : memories.map(mem => (
                                    <tr key={mem.id} className="border-b border-slate-100 hover:bg-slate-50">
                                        <td className="p-3">
                                            <input
                                                type="checkbox"
                                                checked={selectedMemories.has(mem.id)}
                                                onChange={() => toggleSelect(mem.id)}
                                                className="w-4 h-4 rounded"
                                            />
                                        </td>
                                        <td className="p-3">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${getCategoryColor(mem.category)}`}>
                                                {mem.category}
                                            </span>
                                        </td>
                                        <td className="p-3 max-w-md">
                                            <p className="text-sm text-slate-700 truncate">{mem.content}</p>
                                            <p className="text-xs text-slate-400 mt-1">User: {mem.userId.slice(0, 8)}...</p>
                                        </td>
                                        <td className="p-3 text-center">
                                            <span className={`text-sm font-bold ${mem.importance >= 0.7 ? 'text-emerald-600' : 'text-slate-500'}`}>
                                                {(mem.importance * 100).toFixed(0)}%
                                            </span>
                                        </td>
                                        <td className="p-3 text-center text-sm text-slate-600">{mem.accessCount}</td>
                                        <td className="p-3 text-center">
                                            {mem.isStale ? (
                                                <span className="text-amber-500"><Clock className="w-4 h-4 inline" /></span>
                                            ) : (
                                                <span className="text-emerald-500"><CheckCircle2 className="w-4 h-4 inline" /></span>
                                            )}
                                        </td>
                                        <td className="p-3">
                                            <button
                                                onClick={() => handlePromote(mem.id)}
                                                className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                                                title={t.promote}
                                            >
                                                <Globe className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Error Display */}
                {error && (
                    <div className="fixed bottom-6 right-6 bg-rose-500 text-white px-6 py-4 rounded-xl shadow-lg">
                        {error}
                        <button onClick={() => setError(null)} className="ml-4">×</button>
                    </div>
                )}
            </div>
        </div>
    );
};

// Helper component
const StatCard: React.FC<{
    icon?: React.ReactNode;
    label: string;
    value: number | string;
    variant?: 'default' | 'warning';
}> = ({ icon, label, value, variant = 'default' }) => (
    <div className={`
    bg-white rounded-2xl p-4 shadow-sm
    ${variant === 'warning' ? 'border-2 border-amber-200' : ''}
  `}>
        <div className="flex items-center gap-2 mb-2">
            {icon && <span className="text-slate-400">{icon}</span>}
            <span className="text-xs font-bold text-slate-500 uppercase">{label}</span>
        </div>
        <p className={`text-2xl font-black ${variant === 'warning' ? 'text-amber-600' : 'text-slate-900'}`}>
            {value}
        </p>
    </div>
);

export default KnowledgeExplorer;
