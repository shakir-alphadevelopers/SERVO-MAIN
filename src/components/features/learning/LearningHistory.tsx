import React, { useEffect, useState } from 'react';
import {
    History,
    Brain,
    Trash2,
    Search,
    TrendingUp,
    MessageSquare,
    Sparkles,
    AlertCircle
} from 'lucide-react';
import {
    getUserMemories,
    deleteUserMemory,
    getGlobalInsights,
    getWorkspacePatterns,
    formatMemoryStats,
    formatRelativeDate,
    UserMemory,
    GlobalInsight
} from '@/services/core/learningService';

export const LearningHistory: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'personal' | 'team' | 'global'>('personal');
    const [selectedType, setSelectedType] = useState<string>('all');
    const [memories, setMemories] = useState<UserMemory[]>([]);
    const [globalInsights, setGlobalInsights] = useState<GlobalInsight[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchData();
    }, [activeTab, selectedType]);

    const fetchData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            if (activeTab === 'personal') {
                const { memories } = await getUserMemories({
                    actionType: selectedType !== 'all' ? selectedType : undefined
                });
                setMemories(memories);
            } else if (activeTab === 'global') {
                const { insights } = await getGlobalInsights();
                setGlobalInsights(insights);
            }
            // TODO: Workspace implementation
        } catch (err) {
            setError('Neizdevās ielādēt datus. Lūdzu mēģiniet vēlreiz.');
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Vai tiešām vēlaties dzēst šo atmiņu?')) return;

        try {
            await deleteUserMemory(id);
            setMemories(prev => prev.filter(m => m.id !== id));
        } catch (err) {
            alert('Kļūda dzēšot atmiņu');
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-full flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 bg-gray-50/50">
                <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
                        <Brain size={20} />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">AI Learning Center</h2>
                        <p className="text-sm text-gray-500">Pārvaldi ko AI ir iemācījies par tevi</p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-4 text-sm font-medium text-gray-500 border-b border-gray-200">
                    <button
                        onClick={() => setActiveTab('personal')}
                        className={`pb-2 px-1 flex items-center gap-2 transition-colors ${activeTab === 'personal'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'hover:text-gray-700'
                            }`}
                    >
                        <History size={16} />
                        Manas Atmiņas
                    </button>
                    <button
                        onClick={() => setActiveTab('team')}
                        className={`pb-2 px-1 flex items-center gap-2 transition-colors ${activeTab === 'team'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'hover:text-gray-700'
                            }`}
                    >
                        <TrendingUp size={16} />
                        Komandas Zināšanas
                    </button>
                    <button
                        onClick={() => setActiveTab('global')}
                        className={`pb-2 px-1 flex items-center gap-2 transition-colors ${activeTab === 'global'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'hover:text-gray-700'
                            }`}
                    >
                        <Sparkles size={16} />
                        Global Insights
                    </button>
                </div>
            </div>

            {/* Filters */}
            {activeTab === 'personal' && (
                <div className="px-4 py-2 border-b border-gray-100 flex gap-2 overflow-x-auto no-scrollbar">
                    {[
                        { id: 'all', label: 'All' },
                        { id: 'creative_generation', label: 'Creative' },
                        { id: 'csv_analysis', label: 'CSV Analysis' },
                        { id: 'meta_analysis', label: 'Meta Ads' },
                        { id: 'strategy_generation', label: 'Strategy' },
                    ].map(type => (
                        <button
                            key={type.id}
                            onClick={() => setSelectedType(type.id)}
                            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${selectedType === type.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                        >
                            {type.label}
                        </button>
                    ))}
                </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4">
                {isLoading ? (
                    <div className="flex items-center justify-center h-40">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center justify-center h-40 text-center text-gray-500">
                        <AlertCircle className="w-8 h-8 text-red-400 mb-2" />
                        <p>{error}</p>
                        <button onClick={fetchData} className="mt-2 text-blue-600 hover:underline">Mēģināt vēlreiz</button>
                    </div>
                ) : activeTab === 'personal' ? (
                    <div className="space-y-3">
                        {memories.length === 0 ? (
                            <div className="text-center py-10 text-gray-500">
                                <Brain className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                                <p>AI vēl nav neko iemācījies par tevi.</p>
                                <p className="text-sm mt-1">Sniedz atsauksmes (👍/👎), lai uzlabotu rezultātus.</p>
                            </div>
                        ) : (
                            memories.map((memory) => (
                                <div key={memory.id} className="group p-4 rounded-lg border border-gray-100 bg-white hover:border-blue-100 hover:shadow-sm transition-all relative">
                                    <div className="flex items-start justify-between">
                                        <div className="flex-1 pr-8">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-600 rounded-full">
                                                    {memory.actionType || 'General'}
                                                </span>
                                                <span className="text-xs text-gray-400 flex items-center gap-1">
                                                    <History size={12} />
                                                    {formatRelativeDate(memory.createdAt)}
                                                </span>
                                            </div>
                                            <p className="font-medium text-gray-900 mb-1">{memory.pattern.summary}</p>
                                            <p className="text-sm text-gray-500 line-clamp-2">Rule: {memory.pattern.rule}</p>
                                            <div className="mt-2 text-xs text-gray-400">
                                                {formatMemoryStats(memory)}
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleDelete(memory.id)}
                                            className="absolute top-4 right-4 p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                ) : activeTab === 'global' ? (
                    <div className="space-y-3">
                        {globalInsights.map((insight) => (
                            <div key={insight.id} className="p-4 rounded-lg border border-purple-100 bg-purple-50/30">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-purple-100 text-purple-600 rounded-lg mt-1">
                                        <Sparkles size={18} />
                                    </div>
                                    <div>
                                        <h3 className="font-medium text-gray-900">{insight.summary}</h3>
                                        <p className="text-sm text-gray-600 mt-1 mb-2">Used by {insight.evidenceCount} users • {Math.round(insight.confidence * 100)}% Success Rate</p>
                                        <ul className="text-sm text-gray-500 space-y-1 list-disc pl-4">
                                            {insight.details.slice(0, 2).map((d, i) => (
                                                <li key={i}>{d}</li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-10 text-gray-500">
                        <TrendingUp className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                        <p>Komandas atmiņas drīzumā būs pieejamas.</p>
                    </div>
                )}
            </div>
        </div >
    );
};
