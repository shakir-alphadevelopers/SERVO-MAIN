import React, { useState, useEffect } from 'react';
import { Dataset, DimensionFile, AnalysisLanguage, MetaAdAccount, DateRange } from '@/types';
import { MetaAnalysisView } from './MetaAnalysisView';
import { fetchMetaInsights } from '@/services/integrations/metaService';
import {
    connectMetaAccount,
    checkMetaConnection,
    fetchMetaAdAccounts,
    fetchAllDimensionsBatch,
    fetchCampaignStructure,
    SUPPORTED_DIMENSIONS
} from '@/services/integrations/metaBackendClient';
import { Facebook, ArrowLeft, ChevronRight, Calendar, AlertTriangle, Loader2, Rocket, CheckCircle } from 'lucide-react';
import "@/styles/liquid-glass.css";

// 12-Dimension Engine (v21 compatible)
const DIMENSION_CONFIG = [
    { key: 'DIM_TIME', name: 'Time Trend (Daily)' },
    { key: 'DIM_AGE', name: 'Age Groups' },
    { key: 'DIM_GENDER', name: 'Gender Split' },
    { key: 'DIM_AGE_GENDER', name: 'Age & Gender' },
    { key: 'DIM_PLATFORM', name: 'Platform (FB/IG)' },
    { key: 'DIM_PLACEMENT', name: 'Placements' },
    { key: 'DIM_DEVICE', name: 'Impression Device' },
    { key: 'DIM_PLATFORM_DEVICE', name: 'Platform + Device' },
    { key: 'DIM_COUNTRY', name: 'Country/Region' },
    { key: 'DIM_TIME_OF_DAY', name: 'Time of Day (Hourly)' },
    { key: 'DIM_AUDIENCE_SEGMENTS', name: 'Geo Segments (DMA)' },
    { key: 'DIM_CREATIVE_RELATION', name: 'Creative Format' }
];

interface MetaAnalysisDashboardProps {
    language: AnalysisLanguage;
    onLanguageChange: (lang: AnalysisLanguage) => void;
    onBack: () => void;
}

export const MetaAnalysisDashboard: React.FC<MetaAnalysisDashboardProps> = ({ language, onLanguageChange, onBack }) => {
    const [view, setView] = useState<'CONFIG' | 'ANALYSIS'>('CONFIG');
    const [dataset, setDataset] = useState<Dataset | null>(null);

    const [isConnected, setIsConnected] = useState(false);
    const [accounts, setAccounts] = useState<MetaAdAccount[]>([]);
    const [selectedAccount, setSelectedAccount] = useState<MetaAdAccount | null>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [fetchProgress, setFetchProgress] = useState(0);
    const [fetchStatus, setFetchStatus] = useState<string>('');
    const [error, setError] = useState<string | null>(null);
    const [justConnected, setJustConnected] = useState(false);

    const [dateRange, setDateRange] = useState<DateRange>(() => {
        const end = new Date();
        const start = new Date();
        start.setDate(end.getDate() - 30);
        return {
            label: 'Last 30 Days',
            start: start.toISOString().split('T')[0],
            end: end.toISOString().split('T')[0]
        };
    });

    useEffect(() => {
        const checkConnection = async () => {
            const oauthStatus = sessionStorage.getItem('meta_oauth_status');
            const oauthAccount = sessionStorage.getItem('meta_oauth_account');
            const oauthReason = sessionStorage.getItem('meta_oauth_reason');

            sessionStorage.removeItem('meta_oauth_status');
            sessionStorage.removeItem('meta_oauth_account');
            sessionStorage.removeItem('meta_oauth_reason');

            const urlParams = new URLSearchParams(window.location.search);
            const urlMetaStatus = urlParams.get('meta');

            const isOAuthCallback = oauthStatus === 'connected' || urlMetaStatus === 'connected';
            const isOAuthError = oauthStatus === 'error' || urlMetaStatus === 'error';

            if (isOAuthError) {
                const reason = oauthReason || urlParams.get('reason') || 'Unknown error';
                setError(`Meta connection failed: ${reason}`);
                setIsLoading(false);
                if (urlMetaStatus) window.history.replaceState({}, '', window.location.pathname);
                return;
            }

            if (isOAuthCallback) {
                console.log('🔗 OAuth callback detected - fetching accounts...', { oauthAccount });
                setJustConnected(true);
                if (urlMetaStatus) window.history.replaceState({}, '', window.location.pathname);
            }

            try {
                if (isOAuthCallback) {
                    setIsConnected(true);
                    console.log('📊 Fetching Meta ad accounts after OAuth...');
                    const result = await fetchMetaAdAccounts();
                    console.log('✅ Fetched accounts:', result.data.accounts);
                    setAccounts(result.data.accounts || []);
                    setIsLoading(false);
                    return;
                }

                console.log('🔍 Checking existing Meta connection...');
                const health = await checkMetaConnection();
                console.log('🔍 Token health check result:', health);

                if (health.isValid) {
                    setIsConnected(true);
                    const result = await fetchMetaAdAccounts();
                    console.log('✅ Fetched accounts:', result.data.accounts);
                    setAccounts(result.data.accounts || []);
                } else if (health.needsReauth) {
                    console.log('⚠️ Token needs reauthorization');
                    setIsConnected(false);
                }
            } catch (e: any) {
                console.log('No existing Meta connection or error:', e.message);
                if (e.message?.includes('Token invalid') || e.message?.includes('reconnect')) {
                    setError('Your Meta session has expired. Please reconnect.');
                }
            } finally {
                setIsLoading(false);
            }
        };

        checkConnection();
    }, []);

    const handleConnect = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await connectMetaAccount();
        } catch (err: any) {
            setError(err.message || "Failed to initiate Meta connection");
            setIsLoading(false);
        }
    };

    // ✅ OPTIMIZED: Fetch with batch (3 parallel × 4 chunks = ~12-15s)
    const handleFetchData = async () => {
        if (!isConnected || !selectedAccount) return;
        setIsLoading(true);
        setFetchProgress(0);
        setFetchStatus('Initializing...');
        setError(null);

        try {
            // 0. Fetch Campaign Structure for AI Context
            setFetchStatus('Fetching campaign structure...');
            console.log('🏗️ Fetching campaign structure for AI context...');
            let structure = null;
            try {
                structure = await fetchCampaignStructure(selectedAccount.id);
            } catch (structureError) {
                console.warn('⚠️ Could not fetch campaign structure, proceeding without it:', structureError);
            }

            const files: DimensionFile[] = [];

            // 1. Fetch Creative Performance (Anchor)
            setFetchStatus('Fetching creative insights...');
            console.log('📊 Fetching creative insights...');
            const creativeData = await fetchMetaInsights(selectedAccount.id, '', dateRange.start, dateRange.end);
            if (creativeData.length > 0) {
                files.push({ id: 'core_creative', name: 'Creative Performance (Anchor)', data: creativeData, type: 'DIM_CREATIVE' });
            }
            setFetchProgress(10);

            // 2. Fetch ALL 12 dimensions via BATCH (chunked parallel: 3×4)
            setFetchStatus('Fetching 12 dimensions (optimized batch)...');
            console.log('📊 Fetching 12 dimensions via batch (3 parallel × 4 chunks)...');

            const dimensionKeys = DIMENSION_CONFIG.map(d => d.key);
            const { results, errors } = await fetchAllDimensionsBatch(
                selectedAccount.id,
                dateRange.start,
                dateRange.end,
                dimensionKeys
            );

            // Process results
            let processedCount = 0;
            DIMENSION_CONFIG.forEach((dim, idx) => {
                const data = results[dim.key];
                if (data && data.length > 0) {
                    files.push({
                        id: `dim_${idx}`,
                        name: dim.name,
                        type: dim.key,
                        data: data
                    });
                    console.log(`✅ ${dim.key}: ${data.length} rows`);
                } else if (errors[dim.key]) {
                    console.warn(`⚠️ ${dim.key} failed:`, errors[dim.key]);
                }
                processedCount++;
                setFetchProgress(10 + (90 * processedCount / DIMENSION_CONFIG.length));
            });

            setFetchProgress(100);
            setFetchStatus('Building dataset...');

            if (files.length === 0) {
                throw new Error("No data found. Make sure you have active campaigns in this date range.");
            }

            const successCount = Object.keys(results).length;
            const errorCount = Object.keys(errors).length;
            console.log(`📊 Batch complete: ${successCount} dimensions loaded, ${errorCount} failed`);

            setDataset({
                id: selectedAccount.id,
                name: `Meta: ${selectedAccount.name} (${dateRange.label})`,
                files: files,
                source: 'META',
                currency: selectedAccount.currency,
                campaignStructure: structure
            });
            setView('ANALYSIS');

        } catch (err: any) {
            console.error('❌ Fetch data failed:', err);
            setError(err.message || "Failed to fetch multi-dimensional insights.");
        } finally {
            setIsLoading(false);
            setFetchStatus('');
        }
    };

    const setPresetDate = (days: number | 'lifetime' | 'month', label: string) => {
        const end = new Date();
        let start = new Date();
        if (days === 'lifetime') {
            start = new Date('2010-01-01');
        } else if (days === 'month') {
            start = new Date(end.getFullYear(), end.getMonth(), 1);
        } else {
            start.setDate(end.getDate() - days);
        }
        setDateRange({ label, start: start.toISOString().split('T')[0], end: end.toISOString().split('T')[0] });
    };

    // ANALYSIS VIEW
    if (view === 'ANALYSIS' && dataset) {
        return (
            <div className="max-w-[1500px] mx-auto px-4 py-12">
                <div className="flex justify-between items-center mb-10">
                    <button onClick={() => setView('CONFIG')} className="flex items-center gap-2 text-slate-400 font-black text-xs uppercase hover:text-slate-900 tracking-widest transition-colors">
                        <ArrowLeft className="w-4 h-4" /> Change Account / Date
                    </button>
                    <div className="flex items-center gap-4">
                        <div className="flex bg-slate-200/50 p-1 rounded-2xl">
                            {(['ENG', 'LV'] as const).map(lang => (
                                <button key={lang} onClick={() => onLanguageChange(lang)} className={`px-4 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${language === lang ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>{lang}</button>
                            ))}
                        </div>
                        <button onClick={onBack} className="px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest">Exit</button>
                    </div>
                </div>
                <MetaAnalysisView dataset={dataset} language={language} onLanguageChange={onLanguageChange} />
            </div>
        );
    }

    // CONFIG VIEW
    return (
        <div className="flex flex-col items-center justify-center min-h-screen max-w-3xl mx-auto px-4 py-12 animate-in fade-in duration-500">
            <button onClick={onBack} className="self-start mb-6 text-xs font-black text-slate-400 flex items-center gap-2 uppercase tracking-widest hover:text-slate-600 transition-colors">
                <ArrowLeft className="w-4 h-4" /> Back to Home
            </button>

            <div className="w-full liquid-glass-premium rounded-[2.5rem] shadow-2xl overflow-hidden p-10 relative hover-shine">
                <div className="flex items-center gap-4 mb-8">
                    <div className="p-4 bg-blue-600 rounded-2xl text-white shadow-lg shadow-blue-200">
                        <Facebook className="w-8 h-8" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black text-slate-900">Meta API Analysis</h2>
                        <p className="text-slate-500 font-medium">Secure direct API connection to Ad Manager.</p>
                    </div>
                </div>

                {isLoading && !isConnected && !selectedAccount && (
                    <div className="text-center py-10">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-4" />
                        <p className="text-slate-500 font-medium">{justConnected ? 'Loading your ad accounts...' : 'Checking connection...'}</p>
                    </div>
                )}

                {!isConnected && !isLoading && (
                    <div className="text-center py-10">
                        <p className="text-slate-500 mb-8 max-w-md mx-auto">Connect your Meta account to automatically import campaign data, creative thumbnails, and platform breakdowns.</p>
                        <button onClick={handleConnect} disabled={isLoading} className="px-10 py-5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl text-sm uppercase tracking-widest shadow-xl transition-all disabled:opacity-70 flex items-center gap-3 mx-auto">
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Facebook className="w-5 h-5" />}
                            {isLoading ? 'Connecting...' : 'Connect with Facebook'}
                        </button>
                        {error && <div className="mt-8 bg-red-50 text-red-600 px-6 py-4 rounded-2xl border border-red-100 font-bold text-xs flex items-center justify-center gap-3"><AlertTriangle className="w-5 h-5 shrink-0" /> {error}</div>}
                    </div>
                )}

                {isConnected && !selectedAccount && !isLoading && accounts.length > 0 && (
                    <div className="space-y-4 animate-in slide-in-from-right-4">
                        <div className="flex items-center gap-2 mb-4">
                            <CheckCircle className="w-5 h-5 text-green-500" />
                            <span className="text-sm font-bold text-green-600">{justConnected ? 'Successfully connected to Meta!' : 'Connected to Meta'}</span>
                        </div>
                        <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">Select Ad Account</h3>
                        <div className="space-y-3 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
                            {accounts.map(acc => (
                                <button key={acc.id} onClick={() => setSelectedAccount(acc)} className="w-full p-5 flex items-center justify-between rounded-2xl liquid-glass hover:shadow-lg border border-slate-100 hover:border-indigo-200 transition-all group hover-lift">
                                    <div className="text-left">
                                        <div className="font-black text-lg text-slate-800 group-hover:text-indigo-700 transition-colors">{acc.name}</div>
                                        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">{acc.id} • {acc.currency}</div>
                                    </div>
                                    <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center group-hover:bg-indigo-600 group-hover:border-indigo-600 transition-all shadow-sm">
                                        <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-white" />
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {isConnected && !selectedAccount && !isLoading && accounts.length === 0 && (
                    <div className="text-center py-10">
                        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                        <p className="text-slate-600 font-bold mb-2">No Ad Accounts Found</p>
                        <p className="text-slate-500 text-sm mb-6">Make sure you have access to at least one Meta Ad Account.</p>
                        <button onClick={handleConnect} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm">Reconnect Account</button>
                    </div>
                )}

                {isConnected && selectedAccount && (
                    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
                        <div className="liquid-glass p-6 rounded-2xl flex items-center justify-between">
                            <div>
                                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block mb-1">Active Account</span>
                                <div className="text-xl font-black text-indigo-900">{selectedAccount.name}</div>
                            </div>
                            <button onClick={() => setSelectedAccount(null)} className="text-xs font-bold text-indigo-500 hover:text-indigo-700 underline decoration-indigo-300 decoration-2 underline-offset-4">Change</button>
                        </div>

                        <div className="space-y-4">
                            <label className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2"><Calendar className="w-4 h-4" /> Audit Timeframe</label>
                            <div className="grid grid-cols-4 gap-2">
                                {[{ d: 7, l: 'Last 7 Days', t: '7D' }, { d: 30, l: 'Last 30 Days', t: '30D' }, { d: 'month' as const, l: 'This Month', t: 'Month' }, { d: 'lifetime' as const, l: 'Lifetime', t: 'Max' }].map(p => (
                                    <button key={p.t} onClick={() => setPresetDate(p.d, p.l)} className={`py-3 px-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRange.label === p.l ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>{p.t}</button>
                                ))}
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">Start</span>
                                    <input type="date" value={dateRange.start} onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value, label: 'Custom' }))} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1">End</span>
                                    <input type="date" value={dateRange.end} onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value, label: 'Custom' }))} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500" />
                                </div>
                            </div>
                        </div>

                        {error && <div className="bg-red-50 text-red-600 px-6 py-4 rounded-2xl border border-red-100 font-bold text-xs flex items-center gap-3 animate-in slide-in-from-top-2"><AlertTriangle className="w-5 h-5 shrink-0" /> {error}</div>}

                        {isLoading ? (
                            <div className="w-full bg-slate-50 border border-slate-100 rounded-3xl p-6 text-center space-y-4">
                                <div className="text-xs font-black text-slate-400 uppercase tracking-widest">{fetchStatus || 'Retrieving 12 Dimensions (3 parallel × 4 chunks)...'}</div>
                                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${Math.min(100, fetchProgress)}%` }} />
                                </div>
                                <p className="text-[10px] font-bold text-indigo-600 animate-pulse">Optimized batch processing (~12-15 seconds)...</p>
                            </div>
                        ) : (
                            <button onClick={handleFetchData} className="w-full py-6 bg-slate-900 hover:bg-indigo-600 text-white font-black rounded-3xl text-lg uppercase tracking-widest flex items-center justify-center gap-4 shadow-xl transition-all">
                                <Rocket className="w-5 h-5" /> Run Analysis
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};