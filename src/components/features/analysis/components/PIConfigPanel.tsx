import { useState, useEffect } from 'react';
import { AuditConfig, UploadedFile } from '@/types';
import { Calendar, Database, Zap, AlertCircle, FileSpreadsheet, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db, auth, functions } from '@/services/core/firebase';
import { loginWithMeta, fetchAdAccounts } from '@/services/integrations/metaService';
import { MetaAdAccount } from '@/types';

interface PIConfigPanelProps {
    onStartAudit: (config: AuditConfig & { metaToken?: string }) => void;
    availableCredits: number;
}

const DATE_RANGES = [
    { label: 'Last 7 days', days: 7 },
    { label: 'Last 30 days', days: 30 },
    { label: 'Last 90 days', days: 90 },
    { label: 'Custom', days: 0 }
];

// Fallback datasets (Meta integration Phase 2)
const MOCK_DATASETS = [
    { id: 'meta_campaigns_last_30d', label: 'Meta Campaigns (Last 30 days)', records: 15420 },
    { id: 'meta_campaigns_q4_2024', label: 'Meta Campaigns (Q4 2024)', records: 89350 }
];

export const PIConfigPanel: React.FC<PIConfigPanelProps> = ({
    onStartAudit,
    availableCredits
}) => {
    const [selectedDateRange, setSelectedDateRange] = useState(DATE_RANGES[1]);
    const [selectedDatasetIds, setSelectedDatasetIds] = useState<string[]>([]);
    const [sourceTab, setSourceTab] = useState<'LIBRARY' | 'API'>('LIBRARY');
    const [auditType, setAuditType] = useState<'QUICK' | 'DEEP'>('QUICK');
    const [customStart, setCustomStart] = useState('');
    const [customEnd, setCustomEnd] = useState('');

    // Uploaded files state
    const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
    const [loadingFiles, setLoadingFiles] = useState(true);

    // Meta Integration State
    const [metaAccounts, setMetaAccounts] = useState<MetaAdAccount[]>([]);
    const [metaToken, setMetaToken] = useState<string | null>(null);
    const [loadingMeta, setLoadingMeta] = useState(false);
    const [metaError, setMetaError] = useState<string | null>(null);

    useEffect(() => {
        const fetchLibrary = async () => {
            const user = auth.currentUser;
            if (!user) {
                setLoadingFiles(false);
                return;
            }

            try {
                const reportsRef = collection(db, 'reports');

                // Simplified query to avoid composite index requirement
                const q = query(
                    reportsRef,
                    where('userId', '==', user.uid),
                    limit(50)
                );

                const snapshot = await getDocs(q);
                let files = snapshot.docs
                    .map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }))
                    .filter((doc: any) => doc.uploadDate && typeof doc.uploadDate.seconds === 'number') as UploadedFile[];

                // Client-side sorting
                files.sort((a, b) => {
                    const dateA = a.uploadDate?.seconds || 0;
                    const dateB = b.uploadDate?.seconds || 0;
                    return dateB - dateA;
                });

                setUploadedFiles(files);

                // Auto-select first file if available
                if (files.length > 0) {
                    setSelectedDatasetIds([files[0].id]);
                } else {
                    // Fallback to mock if no uploads or error
                    setSelectedDatasetIds([MOCK_DATASETS[0].id]);
                }
            } catch (error) {
                console.error('Error loading library:', error);
                // Fallback to mock on error
                if (MOCK_DATASETS.length > 0) {
                    setSelectedDatasetIds([MOCK_DATASETS[0].id]);
                }
            } finally {
                setLoadingFiles(false);
            }
        };

        fetchLibrary();
    }, []);

    const creditCost = auditType === 'QUICK' ? 10 : 25;
    const hasEnoughCredits = availableCredits >= creditCost;
    const canStart = hasEnoughCredits && selectedDatasetIds.length > 0; // Validation

    const handleDatasetToggle = (id: string) => {
        // If switching between API (single select for now) and Library, clear others?
        // For MVP, we allow multi-select across types if backend supports it, but let's stick to simple logic:
        setSelectedDatasetIds(prev =>
            prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]
        );
    };

    const handleConnectMeta = async () => {
        setLoadingMeta(true);
        setMetaError(null);
        try {
            const token = await loginWithMeta();
            setMetaToken(token);
            const accounts = await fetchAdAccounts(token);
            setMetaAccounts(accounts);
        } catch (err: any) {
            console.error("Meta Connect Error:", err);
            setMetaError(typeof err === 'string' ? err : "Failed to connect to Meta");
        } finally {
            setLoadingMeta(false);
        }
    };

    const handleStartAudit = () => {
        if (!canStart) return;

        const today = new Date();
        const startDate = selectedDateRange.days > 0
            ? new Date(today.getTime() - selectedDateRange.days * 24 * 60 * 60 * 1000)
            : new Date(customStart);
        const endDate = selectedDateRange.days > 0 ? today : new Date(customEnd);

        const config: AuditConfig & { metaToken?: string } = {
            dateRange: {
                start: startDate.toISOString().split('T')[0],
                end: endDate.toISOString().split('T')[0],
                label: selectedDateRange.label
            },
            datasetIds: selectedDatasetIds, // Send full array to backend
            auditType,
            metaToken: metaToken || undefined // Pass token if authenticating with Meta
        };

        onStartAudit(config);
    };

    return (
        <div className="max-w-4xl mx-auto">
            {/* Hero Section */}
            <div className="text-center mb-12">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-6">
                    <Zap className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black uppercase tracking-widest text-indigo-300">
                        Senior Analyst Console
                    </span>
                </div>
                <h2 className="text-4xl font-black text-white mb-4">
                    Discover Hidden Insights
                </h2>
                <p className="text-lg text-slate-400 max-w-2xl mx-auto">
                    Autonomous data analysis that proactively discovers anomalies, issues, and opportunities without requiring you to know what questions to ask.
                </p>
            </div>

            {/* Configuration Card */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl"
            >
                {/* Date Range */}
                <div className="mb-8">
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider">
                        <Calendar className="w-4 h-4" />
                        Date Range
                    </label>
                    <div className="grid grid-cols-4 gap-3">
                        {DATE_RANGES.map((range) => (
                            <button
                                key={range.label}
                                onClick={() => setSelectedDateRange(range)}
                                className={`px-4 py-3 rounded-xl text-sm font-bold transition-all ${selectedDateRange.label === range.label
                                    ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'
                                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                                    }`}
                            >
                                {range.label}
                            </button>
                        ))}
                    </div>

                    {selectedDateRange.label === 'Custom' && (
                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <div>
                                <label className="text-xs text-slate-400 mb-2 block">Start Date</label>
                                <input
                                    type="date"
                                    value={customStart}
                                    onChange={(e) => setCustomStart(e.target.value)}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="text-xs text-slate-400 mb-2 block">End Date</label>
                                <input
                                    type="date"
                                    value={customEnd}
                                    onChange={(e) => setCustomEnd(e.target.value)}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                        </div>
                    )}
                </div>

                <div className="mb-8">
                    <label className="flex items-center gap-2 text-sm font-bold text-slate-300 mb-4 uppercase tracking-wider">
                        <Database className="w-4 h-4" />
                        Select Dataset
                    </label>

                    <div className="space-y-3">
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
                            {loadingFiles ? (
                                <div className="text-slate-500 text-sm">Loading datasets...</div>
                            ) : (
                                <>
                                    <div className="flex p-1 bg-slate-800 rounded-lg mb-2">
                                        <button
                                            onClick={() => setSourceTab('LIBRARY')}
                                            className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-all ${sourceTab === 'LIBRARY' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
                                        >
                                            Library (CSV)
                                        </button>
                                        <button
                                            onClick={() => setSourceTab('API')}
                                            className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-md transition-all ${sourceTab === 'API' ? 'bg-slate-700 text-indigo-400 shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}
                                        >
                                            Integrations (API)
                                        </button>
                                    </div>

                                    {sourceTab === 'LIBRARY' ? (
                                        <>
                                            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Uploaded Files</div>
                                            {uploadedFiles.length > 0 ? uploadedFiles.map(file => (
                                                <label key={file.id} className="flex items-center gap-3 p-3 bg-slate-800 rounded-xl cursor-pointer hover:bg-slate-700 transition-colors border border-transparent hover:border-indigo-500/30">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedDatasetIds.includes(file.id)}
                                                        onChange={() => handleDatasetToggle(file.id)}
                                                        className="w-5 h-5 rounded border-slate-600 text-indigo-500 focus:ring-indigo-500 bg-slate-700"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="text-white font-medium text-sm">{file.fileName}</div>
                                                        <div className="text-xs text-slate-400">{(file.rowCount || 0).toLocaleString()} rows</div>
                                                    </div>
                                                </label>
                                            )) : <div className="text-slate-500 text-xs italic mb-2">No files uploaded</div>}
                                        </>
                                    ) : (
                                        <>
                                            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Connected Accounts</div>

                                            {!metaToken ? (
                                                <div className="text-center py-6 border border-dashed border-slate-700 rounded-xl">
                                                    <p className="text-xs text-slate-400 mb-4">Connect your Meta Ad Account to analyze live campaign data.</p>
                                                    <button
                                                        onClick={handleConnectMeta}
                                                        disabled={loadingMeta}
                                                        className="px-4 py-2 bg-[#1877F2] hover:bg-[#166fe5] text-white rounded-lg text-xs font-bold uppercase tracking-wider flex items-center gap-2 mx-auto transition-all shadow-lg shadow-blue-900/20"
                                                    >
                                                        {loadingMeta ? <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Zap className="w-3 h-3 fill-current" />}
                                                        Connect Facebook Ads
                                                    </button>
                                                    {metaError && <div className="mt-2 text-[10px] text-red-400">{metaError}</div>}
                                                </div>
                                            ) : (
                                                <>
                                                    {metaAccounts.map(account => (
                                                        <label key={account.id} className="flex items-center gap-3 p-3 bg-slate-800 rounded-xl cursor-pointer hover:bg-slate-700 transition-colors border border-transparent hover:border-indigo-500/30">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedDatasetIds.includes(account.id)}
                                                                onChange={() => handleDatasetToggle(account.id)}
                                                                className="w-5 h-5 rounded border-slate-600 text-indigo-500 focus:ring-indigo-500 bg-slate-700"
                                                            />
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-white font-medium text-sm">{account.name}</span>
                                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-500/20 text-green-400">CONNECTED</span>
                                                                </div>
                                                                <div className="text-xs text-slate-400">{account.id} • {account.currency}</div>
                                                            </div>
                                                        </label>
                                                    ))}

                                                    <button
                                                        onClick={() => { setMetaToken(null); setMetaAccounts([]); }}
                                                        className="w-full mt-2 text-xs text-slate-500 hover:text-slate-300"
                                                    >
                                                        Disconnect Account
                                                    </button>
                                                </>
                                            )}

                                            {/* Mocks still available below for testing if needed */}
                                            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-4 mb-2">Sample Data (Mock)</div>
                                            {MOCK_DATASETS.map(dataset => (
                                                <label key={dataset.id} className="flex items-center gap-3 p-3 bg-slate-800 rounded-xl cursor-pointer hover:bg-slate-700 transition-colors border border-transparent hover:border-indigo-500/30">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedDatasetIds.includes(dataset.id)}
                                                        onChange={() => handleDatasetToggle(dataset.id)}
                                                        className="w-5 h-5 rounded border-slate-600 text-indigo-500 focus:ring-indigo-500 bg-slate-700"
                                                    />
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-white font-medium text-sm">{dataset.label}</span>
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-yellow-500/20 text-yellow-400">MOCK</span>
                                                        </div>
                                                        <div className="text-xs text-slate-400">{dataset.records.toLocaleString()} records</div>
                                                    </div>
                                                </label>
                                            ))}
                                        </>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Upload Link */}
                        <div className="flex items-center justify-between text-xs px-1">
                            <span className="text-slate-500">
                                {uploadedFiles.length} file{uploadedFiles.length !== 1 ? 's' : ''} available
                            </span>
                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    // Normally navigate to upload, but for now we rely on external nav
                                    // Ideally this calls a prop or navigation function
                                    // For this MVP, user goes back to Dashboard -> Analysis -> Upload
                                    window.alert("Please go to Dashboard > New Analysis to upload CSV files");
                                }}
                                className="text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition-colors"
                            >
                                <Plus className="w-3 h-3" /> Upload New CSV
                            </a>
                        </div>
                    </div>
                </div>

                {/* Audit Type Toggle */}
                <div className="mb-8">
                    <label className="text-sm font-bold text-slate-300 mb-4 block uppercase tracking-wider">
                        Audit Type
                    </label>
                    <div className="flex items-center gap-4 p-2 bg-slate-800 rounded-xl">
                        <button
                            onClick={() => setAuditType('QUICK')}
                            className={`flex-1 px-6 py-4 rounded-lg font-bold transition-all ${auditType === 'QUICK'
                                ? 'bg-indigo-500 text-white shadow-lg'
                                : 'text-slate-400 hover:text-white'
                                }`}
                        >
                            <div className="text-lg">Quick Audit</div>
                            <div className="text-xs opacity-75 mt-1">5-10 min • Top 5 findings • 10 credits</div>
                        </button>
                        <button
                            onClick={() => setAuditType('DEEP')}
                            disabled
                            className="flex-1 px-6 py-4 rounded-lg font-bold text-slate-600 cursor-not-allowed opacity-50"
                        >
                            <div className="text-lg">Deep Research</div>
                            <div className="text-xs opacity-75 mt-1">15-30 min • Comprehensive • 25 credits</div>
                            <div className="text-xs text-amber-500 mt-2">Coming in Phase 2</div>
                        </button>
                    </div>
                </div>

                {/* Credit Warning */}
                {!hasEnoughCredits && (
                    <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                        <div>
                            <div className="text-sm font-bold text-red-300 mb-1">Insufficient Credits</div>
                            <div className="text-xs text-red-400">
                                You need {creditCost} credits to run this audit. You have {availableCredits} credits available.
                            </div>
                        </div>
                    </div>
                )}

                {/* Start Button */}
                <button
                    onClick={handleStartAudit}
                    disabled={!hasEnoughCredits}
                    className={`w-full py-4 rounded-xl font-black text-lg uppercase tracking-wider transition-all ${hasEnoughCredits
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:shadow-2xl hover:shadow-indigo-500/30 hover:scale-[1.02]'
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                >
                    {hasEnoughCredits ? `Start Audit (${creditCost} credits)` : 'Insufficient Credits'}
                </button>

                {/* Info Footer */}
                <div className="mt-6 pt-6 border-t border-slate-800">
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                            <div className="text-2xl font-black text-white">
                                {(() => {
                                    let totalRecords = 0;
                                    selectedDatasetIds.forEach(id => {
                                        const upload = uploadedFiles.find(f => f.id === id);
                                        if (upload) {
                                            totalRecords += (upload.rowCount || 0);
                                        } else {
                                            const mock = MOCK_DATASETS.find(f => f.id === id);
                                            if (mock) totalRecords += mock.records;
                                        }
                                    });
                                    return totalRecords > 0 ? totalRecords.toLocaleString() : '-';
                                })()}
                            </div>
                            <div className="text-xs text-slate-400 uppercase tracking-wider mt-1">Records</div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-white">{auditType === 'QUICK' ? '5-10' : '15-30'}</div>
                            <div className="text-xs text-slate-400 uppercase tracking-wider mt-1">Minutes</div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-white">{creditCost}</div>
                            <div className="text-xs text-slate-400 uppercase tracking-wider mt-1">Credits</div>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
