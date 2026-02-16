
import React, { useEffect, useState } from 'react';
import { getAuth } from 'firebase/auth';
import { getLibraryItems } from '@/services/core/dbService';
import { LibraryItem } from '@/types';
import { Calendar, Search, ArrowRight, Loader2, PieChart } from 'lucide-react';

interface PIHistoryViewProps {
    onSelectAnalysis: (item: LibraryItem) => void;
    onBack: () => void;
}

export const PIHistoryView: React.FC<PIHistoryViewProps> = ({ onSelectAnalysis, onBack }) => {
    const [history, setHistory] = useState<LibraryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const fetchHistory = async () => {
            const user = getAuth().currentUser;
            if (user) {
                try {
                    const allItems = await getLibraryItems(user.uid);
                    // Filter for only Performance Intelligence audits
                    const audits = allItems.filter(item => item.source === 'AUDIT_SEARCH');
                    setHistory(audits);
                } catch (error) {
                    console.error("Failed to load history:", error);
                }
            }
            setLoading(false);
        };

        fetchHistory();
    }, []);

    const filteredHistory = history.filter(item =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="max-w-4xl mx-auto h-full flex flex-col">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-2xl font-black text-white">Analysis History</h2>
                    <p className="text-slate-400 text-sm">Review your past Performance Intelligence audits.</p>
                </div>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Search..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                    />
                </div>
            </div>

            {loading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin mb-2" />
                    <p className="text-xs font-bold uppercase tracking-wider">Loading History...</p>
                </div>
            ) : filteredHistory.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 bg-slate-900/50 rounded-2xl border border-slate-800 p-12">
                    <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4">
                        <PieChart className="w-8 h-8 text-slate-600" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-1">No analysis history</h3>
                    <p className="text-sm mb-6">You haven't run any Performance Intelligence audits yet.</p>
                    <button
                        onClick={onBack}
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-bold transition-colors"
                    >
                        Start New Analysis
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 overflow-y-auto">
                    {filteredHistory.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => onSelectAnalysis(item)}
                            className="bg-slate-900/50 border border-slate-800 p-6 rounded-xl hover:bg-slate-800 transition-all cursor-pointer group hover:border-indigo-500/30"
                        >
                            <div className="flex justify-between items-center">
                                <div className="flex items-start gap-4">
                                    <div className="p-3 bg-indigo-500/10 rounded-lg text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                                        <PieChart className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-white mb-1 group-hover:text-indigo-400 transition-colors">
                                            {item.title}
                                        </h3>
                                        <p className="text-sm text-slate-400 line-clamp-1 mb-2">
                                            {item.description}
                                        </p>
                                        <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {item.createdAt?.seconds
                                                    ? new Date(item.createdAt.seconds * 1000).toLocaleDateString()
                                                    : 'Unknown Date'}
                                            </span>
                                            <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded uppercase tracking-wider text-[10px] font-bold">
                                                Completed
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <ArrowRight className="w-5 h-5 text-slate-600 group-hover:text-white transition-colors" />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
