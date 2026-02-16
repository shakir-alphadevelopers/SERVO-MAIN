import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dataset, AnalysisLanguage, MetaAdAccount, DateRange, SuggestedAction, ActionChangePreview, DimensionFile } from '@/types';
import { fetchAdAccounts, fetchMetaInsights, fetchDimension, updateAdStatus, updateAdSetBudget, fetchLiveEntityData } from '@/services/integrations/metaService';
import { connectMetaAccount } from '@/services/integrations/metaBackendClient';
import { useUserProfile } from '@/hooks/useUserProfile';
import { AnalysisView } from '@/components/features/analysis/AuditAnalysisDashboard';
import { MagneticButton } from '@/components/shared/ui/MagneticComponents';
import { Facebook, ArrowLeft, ChevronRight, Calendar, AlertTriangle, Loader2, Rocket } from 'lucide-react';
import "@/styles/liquid-glass.css";
import { FeedbackWrapper } from '@/components/shared/FeedbackWrapper';

// The 15-Dimension Holographic Map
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
    { key: 'DIM_MEDIA_TYPE', name: 'Media Asset Type' },
    { key: 'DIM_ACTION_DESTINATION', name: 'Action Destination' },
    { key: 'DIM_CONVERSION_DEVICE', name: 'Conversion Device' },
    { key: 'DIM_CREATIVE_RELATION', name: 'Creative Format' }
];

interface MetaDashboardProps {
    language: AnalysisLanguage;
    onLanguageChange: (lang: AnalysisLanguage) => void;
    onBack: () => void;
}

export const MetaDashboard: React.FC<MetaDashboardProps> = ({ language, onLanguageChange, onBack }) => {
    const { profile: userProfile } = useUserProfile();
    const [searchParams, setSearchParams] = useSearchParams();

    const [view, setView] = useState<'CONFIG' | 'ANALYSIS'>('CONFIG');
    const [dataset, setDataset] = useState<Dataset | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [accounts, setAccounts] = useState<MetaAdAccount[]>([]);
    const [selectedAccount, setSelectedAccount] = useState<MetaAdAccount | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [fetchProgress, setFetchProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);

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

    // ✅ FIXED: Handle OAuth callback return + normal connection check
    useEffect(() => {
        const init = async () => {
            // ✅ Check if we just returned from OAuth callback
            const metaStatus = searchParams.get('meta');
            const justConnected = metaStatus === 'connected';

            // Handle OAuth error first
            if (metaStatus === 'error') {
                const reason = searchParams.get('reason');
                setError(`Meta connection failed: ${reason || 'Unknown error'}`);
                setSearchParams({});
                return;
            }

            // If we just connected, clear URL params to prevent re-triggering
            if (justConnected) {
                console.log('🔗 Just returned from Meta OAuth - fetching accounts...');
                setSearchParams({});
            }

            // Check if already connected via backend OR just connected via OAuth
            const isConnected = justConnected ||
                userProfile?.connectedPlatforms?.includes('facebook') ||
                userProfile?.connectedPlatforms?.includes('Meta');

            if (isConnected && !accessToken) {
                // Set a backend-managed token indicator to unlock the UI
                setAccessToken('backend-managed-token');

                // Fetch accounts
                try {
                    setIsLoading(true);
                    console.log('📊 Fetching Meta ad accounts...');
                    const fetchedAccounts = await fetchAdAccounts('backend-managed-token');
                    console.log('✅ Fetched accounts:', fetchedAccounts);
                    setAccounts(fetchedAccounts);
                    setError(null);
                } catch (e: any) {
                    console.error("❌ Failed to fetch accounts:", e);

                    if (e.message?.includes('Token invalid') || e.message?.includes('reconnect')) {
                        setError("Session expired. Please reconnect your Meta account.");
                        setAccessToken(null);
                    } else {
                        setError("Failed to fetch ad accounts. Please try again.");
                    }
                } finally {
                    setIsLoading(false);
                }
            }
        };

        // Run init when:
        // 1. userProfile loads
        // 2. OR immediately if URL has meta params (just returned from OAuth)
        const metaParam = searchParams.get('meta');
        if (userProfile || metaParam) {
            init();
        }
    }, [userProfile, searchParams, accessToken, setSearchParams]);

    const handleConnect = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await connectMetaAccount();
            // The user will be redirected to Meta OAuth
        } catch (err: any) {
            setError(typeof err === 'string' ? err : "Connection failed. Please try again.");
            setIsLoading(false);
        }
    };

    const handleFetchData = async () => {
        if (!accessToken || !selectedAccount) return;
        setIsLoading(true);
        setFetchProgress(0);
        setError(null);

        try {
            // 0. Fetch Campaign Structure for AI Context
            console.log('🏗️ Fetching campaign structure for AI context...');
            let structure = null;
            try {
                const { fetchCampaignStructure } = await import('@/services/integrations/metaBackendClient');
                structure = await fetchCampaignStructure(selectedAccount.id);
            } catch (structureError) {
                console.warn('⚠️ Could not fetch campaign structure, proceeding without it:', structureError);
            }

            const files: DimensionFile[] = [];

            // 1. Fetch Main Creative Insights (The "Anchor" File)
            const creativeData = await fetchMetaInsights(selectedAccount.id, accessToken, dateRange.start, dateRange.end);
            if (creativeData.length > 0) {
                files.push({ id: 'core_creative', name: 'Creative Performance (Anchor)', data: creativeData, type: 'DIM_CREATIVE' });
            }
            setFetchProgress(10);

            // 2. Fetch 15 Dimensions in Parallel Batches
            const promises = DIMENSION_CONFIG.map(dim =>
                fetchDimension(selectedAccount.id, accessToken, dim.key, dateRange.start, dateRange.end)
                    .then(data => ({ key: dim.key, name: dim.name, data }))
            );

            const results = await Promise.allSettled(promises);

            results.forEach((res, idx) => {
                if (res.status === 'fulfilled' && res.value.data.length > 0) {
                    files.push({
                        id: `dim_${idx}`,
                        name: res.value.name,
                        type: res.value.key,
                        data: res.value.data
                    });
                }
                setFetchProgress(prev => prev + (90 / DIMENSION_CONFIG.length));
            });

            if (files.length === 0) {
                throw new Error("No data found across any dimensions.");
            }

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
            setError(err.message || "Failed to fetch multi-dimensional insights.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyAction = async (action: SuggestedAction): Promise<SuggestedAction> => {
        if (!accessToken) return action;
        const liveData = await fetchLiveEntityData(action.entity_id, action.level, accessToken);
        if (!liveData) return action;

        const verifiedPreview: ActionChangePreview[] = [];
        if (action.type === 'PAUSE_AD' || action.type === 'ACTIVATE_AD') {
            const currentStatus = liveData.status;
            const proposed = action.type === 'PAUSE_AD' ? 'PAUSED' : 'ACTIVE';
            verifiedPreview.push({
                metric: 'Ad Status',
                current: currentStatus,
                proposed: proposed,
                diff: currentStatus === proposed ? 'NO CHANGE' : 'OFF'
            });
        } else if (action.type === 'INCREASE_BUDGET' || action.type === 'DECREASE_BUDGET' || action.type === 'SET_BUDGET') {
            const currentBudget = (parseInt(liveData.daily_budget || '0') / 100);
            const proposedBudget = action.value || currentBudget;
            const diff = proposedBudget - currentBudget;
            verifiedPreview.push({
                metric: 'Daily Budget',
                current: `€${currentBudget.toFixed(2)}`,
                proposed: `€${proposedBudget.toFixed(2)}`,
                diff: diff > 0 ? `+€${diff.toFixed(2)}` : `-€${Math.abs(diff).toFixed(2)}`
            });
        }
        return { ...action, change_preview: verifiedPreview };
    };

    const handleApplyAction = async (action: SuggestedAction): Promise<boolean> => {
        if (!accessToken) return false;
        try {
            if (action.type === 'PAUSE_AD' && action.level === 'AD') return await updateAdStatus(action.entity_id, 'PAUSED', accessToken);
            if (action.type === 'ACTIVATE_AD' && action.level === 'AD') return await updateAdStatus(action.entity_id, 'ACTIVE', accessToken);
            if ((action.type === 'INCREASE_BUDGET' || action.type === 'DECREASE_BUDGET') && action.level === 'ADSET' && action.value) {
                return await updateAdSetBudget(action.entity_id, action.value, accessToken);
            }
            return false;
        } catch (e) {
            console.error("Action Failed:", e);
            throw e;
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
                        <button onClick={onBack} className="px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest">
                            Exit
                        </button>
                    </div>
                </div>
                <FeedbackWrapper
                    data={dataset}
                    context={`Meta Analysis: ${selectedAccount?.name} (${dateRange.label})`}
                    type="meta_analysis"
                    isAnalysisComplete={true}
                    scope={userProfile?.activeWorkspaceId ? 'workspace' : 'user'}
                    workspaceId={userProfile?.activeWorkspaceId || userProfile?.defaultWorkspaceId}
                    fileName={`Meta Report - ${selectedAccount?.name}`}
                    className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm"
                >
                    <AnalysisView
                        data={null}
                        isLoading={false}
                    />
                </FeedbackWrapper>
            </div>
        );
    }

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
                        <h2 className="text-3xl font-black text-slate-900">Meta Integration</h2>
                        <p className="text-slate-500 font-medium">Secure direct API connection to Ad Manager.</p>
                    </div>
                </div>

                {/* Step 1: Not Connected - Show Connect Button */}
                {!accessToken && !isLoading && (
                    <div className="text-center py-10">
                        <p className="text-slate-500 mb-8 max-w-md mx-auto">Connect your Meta account to automatically import campaign data, creative thumbnails, and platform breakdowns.</p>
                        <MagneticButton onClick={handleConnect} disabled={isLoading} className="px-10 py-5 magnetic-button rounded-2xl text-sm uppercase tracking-widest shadow-xl transition-all disabled:opacity-70 flex items-center gap-3 mx-auto">
                            <Facebook className="w-5 h-5" />
                            Connect with Facebook
                        </MagneticButton>
                        {error && <div className="mt-8 bg-red-50 text-red-600 px-6 py-4 rounded-2xl border border-red-100 font-bold text-xs flex items-center justify-center gap-3"><AlertTriangle className="w-5 h-5 shrink-0" /> {error}</div>}
                    </div>
                )}

                {/* Loading State */}
                {isLoading && !selectedAccount && (
                    <div className="text-center py-10">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-4" />
                        <p className="text-slate-500 font-medium">Loading accounts...</p>
                    </div>
                )}

                {/* Step 2: Connected but no account selected */}
                {accessToken && !selectedAccount && !isLoading && accounts.length > 0 && (
                    <div className="space-y-4 animate-in slide-in-from-right-4">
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

                {/* Connected but no accounts found */}
                {accessToken && !selectedAccount && !isLoading && accounts.length === 0 && (
                    <div className="text-center py-10">
                        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                        <p className="text-slate-600 font-bold mb-2">No Ad Accounts Found</p>
                        <p className="text-slate-500 text-sm mb-6">Make sure you have access to at least one Meta Ad Account.</p>
                        <button onClick={handleConnect} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm">
                            Reconnect Account
                        </button>
                    </div>
                )}

                {/* Step 3: Account selected - Date Range & Fetch */}
                {accessToken && selectedAccount && (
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
                                <button onClick={() => setPresetDate(7, 'Last 7 Days')} className={`py-3 px-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRange.label === 'Last 7 Days' ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>7D</button>
                                <button onClick={() => setPresetDate(30, 'Last 30 Days')} className={`py-3 px-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRange.label === 'Last 30 Days' ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>30D</button>
                                <button onClick={() => setPresetDate('month', 'This Month')} className={`py-3 px-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRange.label === 'This Month' ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Month</button>
                                <button onClick={() => setPresetDate('lifetime', 'Lifetime')} className={`py-3 px-1 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${dateRange.label === 'Lifetime' ? 'bg-slate-900 text-white shadow-lg' : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Max</button>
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
                                <div className="text-xs font-black text-slate-400 uppercase tracking-widest">Retrieving 15 Dimensions...</div>
                                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${Math.min(100, fetchProgress)}%` }} />
                                </div>
                                <p className="text-[10px] font-bold text-indigo-600 animate-pulse">Building Holographic Data Model...</p>
                            </div>
                        ) : (
                            <MagneticButton
                                onClick={handleFetchData}
                                className="w-full py-6 magnetic-button rounded-3xl text-sm uppercase tracking-widest shadow-xl flex items-center justify-center gap-3"
                            >
                                <Rocket className="w-5 h-5" /> Run Holographic Audit
                            </MagneticButton>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};