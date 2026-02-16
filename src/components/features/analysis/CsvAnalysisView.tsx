
import React, { useEffect, useState } from 'react';
import { Dataset, AnalysisLanguage, AdPilotAnalysis } from '@/types';
import { useUserProfile } from '@/hooks/useUserProfile';
import { AnalysisView as AuditAnalysisDashboard } from './AuditAnalysisDashboard';
import { LiveAudioConsole } from '@/components/templates/LiveAudioConsole';
import { MultiFileDataTable } from './MultiFileDataTable';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AlertTriangle, CheckCircle, Clock, Loader2, Mic, RefreshCw, Table as TableIcon, XCircle, Download } from 'lucide-react';
import { exportAnalysisToPDF } from '@/utils/pdfExport';
import { exportToCSV } from '@/utils/csvHelper';
import { analytics, withPerformanceTracking } from '@/utils/analytics';
import { auth } from '@/services/core/firebase';
import { FeedbackWrapper } from '@/components/shared/FeedbackWrapper';
import { trackUserAction } from '@/services/core/learningService';

interface FileAnalysisResult {
    fileName: string;
    status: 'pending' | 'analyzing' | 'success' | 'failed' | 'retrying';
    data?: any;
    error?: string;
    retryCount?: number;
}

interface AnalysisState {
    stage: 'idle' | 'local' | 'batch' | 'synthesis' | 'complete' | 'error';
    progress: number; // 0-100
    message: string;
    currentFile?: string;
    filesComplete?: number;
    filesTotal?: number;
}

// Partial Results UI Component
const PartialResultsPanel: React.FC<{
    results: FileAnalysisResult[];
    onRetry: (fileName: string) => void;
    onContinue: () => void;
}> = ({ results, onRetry, onContinue }) => {
    const failed = results.filter(r => r.status === 'failed');
    const success = results.filter(r => r.status === 'success');

    if (failed.length === 0) return null;

    return (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl animate-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                    <h4 className="font-bold text-amber-900 mb-2">
                        Partial Analysis Complete
                    </h4>
                    <p className="text-sm text-amber-800 mb-3">
                        {success.length} of {results.length} files analyzed successfully.
                        {failed.length} file{failed.length > 1 ? 's' : ''} failed.
                    </p>

                    {/* Failed Files List */}
                    <div className="space-y-2 mb-3">
                        {failed.map(f => (
                            <div key={f.fileName} className="flex items-center justify-between p-2 bg-white rounded-lg border border-amber-100">
                                <div className="flex-1">
                                    <div className="text-sm font-bold text-slate-900">{f.fileName}</div>
                                    <div className="text-xs text-slate-500">{f.error}</div>
                                </div>
                                <button
                                    onClick={() => onRetry(f.fileName)}
                                    className="px-3 py-1 text-xs font-bold text-amber-700 hover:bg-amber-100 rounded-lg transition-colors border border-amber-200"
                                >
                                    Retry
                                </button>
                            </div>
                        ))}
                    </div>

                    <button
                        onClick={onContinue}
                        className="w-full px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl transition-colors shadow-sm"
                    >
                        Continue with {success.length} Successful Files
                    </button>
                </div>
            </div>
        </div>
    );
};

// Real-time per-file progress component
const FileProgressList: React.FC<{ files: FileAnalysisResult[] }> = ({ files }) => {
    return (
        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
            {files.map(file => (
                <div key={file.fileName} className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-100 shadow-sm transition-all">
                    {/* Status Icon */}
                    <div className="flex-shrink-0">
                        {file.status === 'success' && (
                            <CheckCircle className="w-5 h-5 text-emerald-500" />
                        )}
                        {file.status === 'analyzing' && (
                            <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                        )}
                        {file.status === 'retrying' && (
                            <RefreshCw className="w-5 h-5 text-amber-500 animate-spin" />
                        )}
                        {file.status === 'failed' && (
                            <XCircle className="w-5 h-5 text-rose-500" />
                        )}
                        {file.status === 'pending' && (
                            <Clock className="w-5 h-5 text-slate-300" />
                        )}
                    </div>

                    {/* File Info */}
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                            {file.fileName}
                        </div>
                        <div className="text-xs text-slate-500">
                            {file.status === 'retrying' && `Retry ${file.retryCount || 0}...`}
                            {file.status === 'analyzing' && 'Analyzing...'}
                            {file.status === 'success' && 'Complete'}
                            {file.status === 'failed' && (file.error || 'Failed')}
                            {file.status === 'pending' && 'Waiting...'}
                        </div>
                    </div>

                    {/* Time Badge */}
                    {file.status === 'success' && file.data?._meta?.processingTimeMs && (
                        <div className="text-xs font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-md">
                            {(file.data._meta.processingTimeMs / 1000).toFixed(1)}s
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
};


// NEW: Progress indicator component
const AnalysisProgress: React.FC<{ state: AnalysisState }> = ({ state }) => {
    if (state.stage === 'idle' || state.stage === 'complete') return null;

    const stageIcons = {
        local: '📊',
        batch: '🤖',
        synthesis: '🔮',
        error: '❌'
    };

    const stageLabels = {
        local: 'Calculating Metrics',
        batch: 'AI Analysis',
        synthesis: 'Synthesizing Insights',
        error: 'Error'
    };

    return (
        <div className="fixed bottom-8 right-8 z-50 bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 min-w-[320px] animate-in slide-in-from-bottom-4">
            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">{stageIcons[state.stage as keyof typeof stageIcons] || '⏳'}</span>
                <div className="flex-1">
                    <h3 className="font-bold text-slate-900">
                        {stageLabels[state.stage as keyof typeof stageLabels] || 'Processing'}
                    </h3>
                    <p className="text-xs text-slate-500">{state.message}</p>
                </div>
                {state.stage !== 'error' && (
                    <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
                )}
            </div>

            {/* Progress Bar */}
            {state.stage !== 'error' && (
                <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                        <span>{state.progress}%</span>
                        {state.filesTotal !== undefined && (
                            <span>{state.filesComplete || 0}/{state.filesTotal} files</span>
                        )}
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500 ease-out"
                            style={{ width: `${state.progress}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Stage Indicators */}
            <div className="flex gap-2 mt-4">
                {['local', 'batch', 'synthesis'].map((stage, idx) => (
                    <div
                        key={stage}
                        className={`flex-1 h-1 rounded-full transition-all ${state.stage === stage ? 'bg-indigo-500' :
                            state.progress > (idx + 1) * 33 ? 'bg-emerald-500' :
                                'bg-slate-200'
                            }`}
                    />
                ))}
            </div>
        </div>
    );
};

interface CsvAnalysisViewProps {
    dataset: Dataset | null;
    language: AnalysisLanguage;
    onLanguageChange: (lang: AnalysisLanguage) => void;
}

export const CsvAnalysisView: React.FC<CsvAnalysisViewProps> = ({
    dataset,
    language,
    onLanguageChange
}) => {
    const { profile: userProfile } = useUserProfile();
    const [analysisResult, setAnalysisResult] = useState<AdPilotAnalysis | null>(null);
    const [fileResults, setFileResults] = useState<FileAnalysisResult[]>([]);

    // Multi-stage loading state
    const [analysisState, setAnalysisState] = useState<AnalysisState>({
        stage: 'idle',
        progress: 0,
        message: ''
    });

    // Derived isLoading for backward compatibility
    const isLoading = analysisState.stage === 'local' ||
        analysisState.stage === 'batch' ||
        analysisState.stage === 'synthesis';

    const [error, setError] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'DASHBOARD' | 'RAW_DATA'>('DASHBOARD');
    const [showAudioConsole, setShowAudioConsole] = useState(false);

    useEffect(() => {
        console.log("CsvAnalysisView V2 Loaded", { dataset: !!dataset, profile: !!userProfile });
        // Wait for BOTH dataset and user profile to be ready
        if (dataset && !analysisResult && userProfile?.uid) {
            runAnalysis();
        }
    }, [dataset, language, userProfile?.uid]);

    const runAnalysis = async () => {
        if (!dataset) return;

        // Initialize file progress
        setFileResults(dataset.files.map(f => ({
            fileName: f.name,
            status: 'pending'
        })));

        setAnalysisState({
            stage: 'local',
            progress: 5,
            message: 'Calculating local metrics...',
            filesTotal: dataset.files.length
        });
        setError(null);

        try {
            if (!userProfile?.uid) throw new Error("User profile not loaded");
            const finalWorkspaceId = userProfile?.activeWorkspaceId || userProfile?.defaultWorkspaceId;
            if (!finalWorkspaceId) throw new Error("No active workspace");

            // Dynamic import for services
            const { calculateLocalAudit, synthesizeReports } = await import('@/services/api/csvGeminiService');

            // ✅ FIX: Detect same-campaign BEFORE local metrics calculation
            // Same-campaign = all files have identical spend (dimensional views of same data)
            const detectSameCampaign = (files: typeof dataset.files): boolean => {
                if (files.length < 2) return false;

                try {
                    // Calculate total spend for each file
                    const spends = files.map(f => {
                        const rows = f.data || [];
                        let spend = 0;
                        for (const row of rows) {
                            // Look for spend-related columns
                            const spendValue = row['Amount spent (EUR)'] || row['Spend'] || row['spend'] ||
                                row['Amount Spent'] || row['Cost'] || row['amount_spent'] || 0;
                            spend += parseFloat(String(spendValue).replace(/[^0-9.-]/g, '')) || 0;
                        }
                        return Math.round(spend * 100) / 100;
                    });

                    // All files must have same spend (within 1% tolerance)
                    const baseSpend = spends[0];
                    if (baseSpend === 0) return false;

                    const isSame = spends.every(s => {
                        const diff = Math.abs(s - baseSpend);
                        return diff / baseSpend < 0.01; // 1% tolerance
                    });

                    console.log('📊 Same-campaign detection:', { spends, baseSpend, isSame });
                    return isSame;
                } catch (e) {
                    console.warn('Same-campaign detection error:', e);
                    return false;
                }
            };

            const isSameCampaignDetected = detectSameCampaign(dataset.files);

            // STAGE 1: LOCAL (Instant)
            // ✅ FIX: For same-campaign, use FIRST FILE ONLY to avoid doubling metrics
            let masterCsvText: string;
            let displayMode: string;

            if (isSameCampaignDetected) {
                // Same campaign: use first file only (all files have identical total spend)
                const firstFileRows = dataset.files[0].data;
                masterCsvText = exportToCSV(firstFileRows);
                displayMode = 'same-campaign-first-file';
                console.log('📊 Same-campaign detected: Using FIRST FILE metrics only', {
                    fileName: dataset.files[0].name,
                    rowCount: firstFileRows.length
                });
            } else {
                // Different campaigns: sum all rows
                const allRows = dataset.files.flatMap(f => f.data);
                masterCsvText = exportToCSV(allRows);
                displayMode = 'multi-campaign-summed';
                console.log('📊 Different campaigns: Summing all file metrics', {
                    fileCount: dataset.files.length,
                    totalRows: allRows.length
                });
            }

            const masterLocalResult = calculateLocalAudit(masterCsvText);

            console.log('📊 Local metrics calculated:', {
                displayMode,
                spend: masterLocalResult.key_metrics.spend,
                isSameCampaign: isSameCampaignDetected
            });

            setAnalysisResult(masterLocalResult); // Show charts immediately

            setAnalysisState({
                stage: 'batch',
                progress: 15,
                message: 'Analyzing files with AI...',
                filesComplete: 0,
                filesTotal: dataset.files.length
            });

            // Mark all as analyzing
            setFileResults(prev => prev.map(f => ({ ...f, status: 'analyzing' })));

            // 2. Add analytics.trackFeature('csv_analysis', 'started', ...) in runAnalysis.
            analytics.trackFeature('csv_analysis', 'started', {
                fileCount: dataset.files.length,
                totalFiles: dataset.files.length,
                language: language,
                workspaceId: finalWorkspaceId
            });

            // ✅ NEW: Extract and Save Text Assets for "Text Learning"
            // This runs in parallel with formatting but doesn't block the UI immediately
            try {
                // Determine platform from first file (heuristic)
                let platform: 'meta' | 'google' | 'tiktok' | 'linkedin' = 'meta';
                const firstHeaders = Object.keys(dataset.files[0].data[0] || {}).join(' ').toLowerCase();

                if (firstHeaders.includes('ad set') || firstHeaders.includes('facebook') || firstHeaders.includes('impression')) {
                    platform = 'meta';
                } else if (firstHeaders.includes('keyword') || firstHeaders.includes('google')) {
                    platform = 'google';
                } else if (firstHeaders.includes('tiktok')) {
                    platform = 'tiktok';
                }

                // Import each file as a campaign source to extract texts
                const { StorageService } = await import('@/services/storage/storageService');

                // We create a "Campaign" for each CSV to store its assets
                // The user wants "Text Learning", so we must save these texts to Firestore/Storage
                dataset.files.forEach(async (file) => {
                    try {
                        const csvContent = exportToCSV(file.data);
                        // Create a Blob/File from content to pass to existing service
                        const csvFile = new File([csvContent], file.name, { type: 'text/csv' });

                        await StorageService.importCampaignFromCSV(
                            finalWorkspaceId,
                            platform,
                            csvFile,
                            dataset.name || file.name // Use dataset name as campaign name wrapper
                        );
                        console.log(`✅ Extracted assets (Text Learning) for ${file.name}`);
                    } catch (e) {
                        console.warn(`⚠️ Failed to extract assets for ${file.name}`, e);
                        // Don't fail the whole analysis, just log
                    }
                });

            } catch (assetErr) {
                console.warn("Text asset extraction skipped:", assetErr);
            }

            // STAGE 2: BATCH ANALYSIS
            const FUNCTIONS_BASE = (import.meta as any).env.VITE_FUNCTIONS_BASE_URL ||
                "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

            const requestId = `batch_${Date.now()}`;

            // Add AbortController with 10min timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 600_000); // 10 min

            try {
                // Check user authentication before making request
                const currentUser = auth.currentUser;
                if (!currentUser) {
                    throw new Error("Not authenticated. Please log in again.");
                }
                const freshToken = await currentUser.getIdToken(true);

                const response = await fetch(`${FUNCTIONS_BASE}/geminiAnalyzeCsvBatch`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${freshToken}`,
                        'X-Request-ID': requestId
                    },
                    body: JSON.stringify({
                        workspaceId: finalWorkspaceId,
                        language,
                        files: dataset.files.map(f => ({
                            name: f.name,
                            csvText: exportToCSV(f.data)
                        }))
                    }),
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                // Read SSE stream
                const reader = response.body?.getReader();
                const decoder = new TextDecoder();
                let buffer = '';

                while (reader) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || ''; // Keep incomplete line in buffer

                    for (const line of lines) {
                        if (!line.startsWith('data: ')) continue;

                        const data = JSON.parse(line.replace('data: ', ''));

                        if (data.type === 'progress') {
                            setAnalysisState({
                                stage: data.stage as any,
                                progress: data.progress,
                                message: data.message,
                                filesComplete: data.completedSteps,
                                filesTotal: data.totalSteps
                            });

                            // Update file results
                            if (data.fileName) {
                                setFileResults(prev => prev.map(f =>
                                    f.fileName === data.fileName
                                        ? { ...f, status: data.stage === 'error' ? 'failed' : 'success', error: data.error }
                                        : f
                                ));
                            }
                        }

                        if (data.type === 'complete') {
                            clearTimeout(timeoutId);

                            const batchData = data.data;
                            let successes = batchData.results || [];
                            const failures = batchData.failures || [];

                            // ✅ FIX: Sanitize malformed benchmarks strings (Backend truncation workaround)
                            successes = successes.map((res: any) => {
                                if (res.benchmarks && typeof res.benchmarks === 'string') {
                                    try {
                                        res.benchmarks = JSON.parse(res.benchmarks);
                                    } catch (e) {
                                        console.warn('⚠️ Failed to parse benchmarks JSON (likely truncated), defaulting to empty.', e);
                                        res.benchmarks = [];
                                    }
                                }
                                return res;
                            });

                            // Store synthesis for display
                            if (batchData.synthesis) {
                                console.log('Cross-file synthesis:', batchData.synthesis);
                            }

                            // Update file results
                            setFileResults(prev => prev.map(f => {
                                const success = successes.find((s: any) => s.file_name === f.fileName);
                                if (success) return { ...f, status: 'success', data: success };

                                const fail = failures.find((fail: any) => fail.fileName === f.fileName);
                                if (fail) return { ...f, status: 'failed', error: fail.error };

                                return { ...f, status: 'failed', error: 'Unknown state' };
                            }));

                            // Track completion
                            analytics.trackFeature('csv_analysis', 'completed', {
                                fileCount: dataset.files.length,
                                successfulFiles: successes.length,
                                failedFiles: failures.length,
                                language: language,
                                workspaceId: finalWorkspaceId
                            });

                            // If ALL failed
                            if (successes.length === 0) {
                                setAnalysisState({
                                    stage: 'error',
                                    progress: 0,
                                    message: "All files failed analysis."
                                });
                                return;
                            }

                            // Update progress after batch
                            setAnalysisState({
                                stage: 'synthesis',
                                progress: 90,
                                message: 'Finalizing results...',
                                filesComplete: successes.length,
                                filesTotal: dataset.files.length
                            });

                            // Extract dimension from filename
                            const extractDimension = (fileName: string): string => {
                                if (!fileName) return 'Unknown';
                                const matches = fileName.match(/(Age|Device|Gender|Platform|Placement|Time|Daily|Day)/gi);
                                if (!matches || matches.length === 0) return 'Unknown';
                                const primary = matches[matches.length - 1];
                                return primary.charAt(0).toUpperCase() + primary.slice(1).toLowerCase();
                            };

                            // Use early same-campaign detection
                            const isSameCampaign = isSameCampaignDetected;
                            console.log('📊 Using early same-campaign detection:', isSameCampaign);

                            // Filter out partial/error reports before synthesis
                            const validReports = successes.filter((report: any) =>
                                !report.partial &&
                                !report.error_type &&
                                (report.integrated_score ?? 0) > 0
                            );

                            if (validReports.length === 0) {
                                console.warn('⚠️ All reports failed validation, using all successes');
                            }

                            const reportsToSynthesize = validReports.length > 0 ? validReports : successes;

                            // Extract dimensions from valid reports
                            const dimensions = reportsToSynthesize.map((r: any) =>
                                extractDimension(r.file_name || r._meta?.fileName || '')
                            );

                            console.log('📊 Synthesis preparation:', {
                                isSameCampaign,
                                totalReports: reportsToSynthesize.length,
                                dimensions,
                                filteredOut: successes.length - reportsToSynthesize.length
                            });

                            // STAGE 3: SYNTHESIS (Only use valid results)
                            let finalPayload: any = null;
                            let synthesisResult = batchData.synthesis;

                            // Parse synthesis if it's a string (Safety check)
                            if (typeof synthesisResult === 'string') {
                                try {
                                    synthesisResult = JSON.parse(synthesisResult);
                                } catch (e) {
                                    console.warn('Failed to parse batch synthesis JSON', e);
                                    synthesisResult = null;
                                }
                            }

                            // ✅ FIX: Map Gemini 'executiveSummary' to 'executive_verdict'
                            if (synthesisResult && !synthesisResult.executive_verdict && synthesisResult.executiveSummary) {
                                synthesisResult.executive_verdict = {
                                    headline: "Synthesis Insights",
                                    summary: synthesisResult.executiveSummary,
                                    micro_bridge: "Cross-dimensional Analysis"
                                };
                            }

                            // ✅ NEW: Check if synthesis is an error object
                            if (synthesisResult && (synthesisResult.error || !synthesisResult.executive_verdict)) {
                                console.warn('⚠️ Synthesis invalid or error:', synthesisResult);
                                synthesisResult = null;
                            }

                            if (synthesisResult) {
                                console.log('✅ Using synthesis from batch response (No extra call needed)');

                                let finalKeyMetrics = masterLocalResult.key_metrics;

                                // Helper for formatting
                                const fmt = (val: number, type: 'currency' | 'percent' | 'number') => {
                                    if (type === 'currency') return '€' + (val || 0).toFixed(2);
                                    if (type === 'percent') return (val || 0).toFixed(2) + '%';
                                    return (val || 0).toLocaleString();
                                };

                                // ✅ FIX: Use local metrics as truth. Do not overwrite with partial AI report metrics.
                                // Previously this would overwrite trustworthy local metrics with potentially lower AI-parsed metrics.
                                /*
                                const firstReport = reportsToSynthesize[0].truthMetrics;
                                finalKeyMetrics = {
                                    spend: fmt(firstReport.spend || 0, 'currency'),
                                    cpa: fmt(firstReport.cpa || 0, 'currency'),
                                    roas: fmt(firstReport.roas || 0, 'number') + 'x',
                                    conversions: fmt(firstReport.conversions || 0, 'number')
                                } as any;
                                */
                                finalKeyMetrics = { ...masterLocalResult.key_metrics };

                                finalPayload = {
                                    ...masterLocalResult,
                                    key_metrics: finalKeyMetrics,
                                    executive_verdict: synthesisResult.executive_verdict,
                                    strategic_grid: synthesisResult.strategic_grid,
                                    deepInsights: synthesisResult.deepInsights,
                                    integrated_score: synthesisResult.integrated_score || masterLocalResult.integrated_score,
                                    _meta: {
                                        ...synthesisResult._meta,
                                        batchSummary: batchData.summary,
                                        isSameCampaign,
                                        dimensions,
                                        source: 'CSV'
                                    }
                                };

                            } else if (reportsToSynthesize.length > 1) {
                                // Infer region from language or use default
                                const region = language === 'LV' ? 'Latvia' : undefined;

                                const synthesized = await synthesizeReports({
                                    reports: reportsToSynthesize,
                                    creative: true,
                                    isSameCampaign,
                                    dimensions,
                                    enableSearch: true,
                                    region
                                });

                                // ✅ FIX: If same campaign, use first report's metrics (not sum)
                                let finalKeyMetrics = masterLocalResult.key_metrics;

                                if (isSameCampaign && reportsToSynthesize[0]?.truthMetrics) {
                                    const firstReport = reportsToSynthesize[0].truthMetrics;
                                    const fmt = (val: number, type: 'currency' | 'percent' | 'number') => {
                                        if (type === 'currency') return '€' + (val || 0).toFixed(2);
                                        if (type === 'percent') return (val || 0).toFixed(2) + '%';
                                        return (val || 0).toLocaleString();
                                    };

                                    // ✅ FIX: Use local metrics as truth logic.
                                    /*
                                    finalKeyMetrics = {
                                        spend: fmt(firstReport.spend || 0, 'currency'),
                                        cpa: fmt(firstReport.cpa || 0, 'currency'),
                                        roas: fmt(firstReport.roas || 0, 'number') + 'x',
                                        conversions: fmt(firstReport.conversions || 0, 'number')
                                    } as any;

                                    console.log('✅ Using first report metrics (same campaign):', finalKeyMetrics);
                                    */
                                    finalKeyMetrics = { ...masterLocalResult.key_metrics };
                                    console.log('✅ Using preserved local metrics (CSV Batch):', finalKeyMetrics);
                                }

                                finalPayload = {
                                    ...masterLocalResult,
                                    key_metrics: finalKeyMetrics,  // Corrected metrics
                                    executive_verdict: synthesized.executive_verdict,
                                    strategic_grid: synthesized.strategic_grid,
                                    deepInsights: synthesized.deepInsights,
                                    integrated_score: synthesized.integrated_score || masterLocalResult.integrated_score,
                                    _meta: {
                                        ...synthesized._meta,
                                        batchSummary: batchData.summary,
                                        isSameCampaign,
                                        dimensions
                                    }
                                };
                            } else if (successes.length === 1) {
                                // Normalize single result to ensure required array properties
                                const singleResult = successes[0];

                                if (!singleResult.strategic_grid) {
                                    console.warn('⚠️ Backend returned partial data without strategic_grid', singleResult);
                                }

                                finalPayload = {
                                    ...masterLocalResult,
                                    ...singleResult,
                                    strategic_grid: Array.isArray(singleResult.strategic_grid) ? singleResult.strategic_grid : [],
                                    action_center: Array.isArray(singleResult.action_center) ? singleResult.action_center : [],
                                    trends: Array.isArray(singleResult.trends) ? singleResult.trends : masterLocalResult.trends ?? [],
                                };
                            } else {
                                // Fallback to local only (already set)
                                finalPayload = {
                                    ...masterLocalResult,
                                    executive_verdict: {
                                        headline: "Analysis Incomplete",
                                        sub_headline: "Metrics processed locally.",
                                        summary: "AI analysis failed for all files. Showing local metrics only.",
                                        micro_bridge: "Incomplete"
                                    }
                                };
                            }

                            setAnalysisResult(finalPayload);

                            // COMPLETE
                            setAnalysisState({
                                stage: 'complete',
                                progress: 100,
                                message: 'Analysis complete!',
                                filesComplete: successes.length,
                                filesTotal: dataset.files.length
                            });

                            // === SAVE TO FIRESTORE ===
                            if (finalPayload) {
                                try {
                                    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
                                    const { db } = await import('@/services/core/firebase');
                                    const { sanitizeForFirestore } = await import('@/utils/firestoreHelper');

                                    const updatePromises = dataset.files.map(async (file) => {
                                        if (!file.id) return; // Should not happen if created via CsvDashboard

                                        const reportRef = doc(db, 'reports', file.id);
                                        // Sanitize data to remove undefined values
                                        const safeData = sanitizeForFirestore(finalPayload);

                                        await setDoc(reportRef, {
                                            status: 'completed',
                                            data: safeData,
                                            score: typeof finalPayload.integrated_score === 'number' ? finalPayload.integrated_score : finalPayload.integrated_score?.aisScore || 0,
                                            summary: finalPayload.executive_verdict?.headline || "CSV Analysis",
                                            datasetName: dataset.name || file.name,
                                            // Ensure basic metadata exists if this is a new doc (fallback for storage failure)
                                            userId: userProfile?.uid,
                                            fileName: file.name,
                                            updatedAt: serverTimestamp()
                                        }, { merge: true });
                                    });

                                    await Promise.all(updatePromises);
                                    console.log("✅ Analysis saved to Firestore for", dataset.files.length, "reports.");

                                } catch (saveErr) {
                                    console.error("Failed to save analysis to Firestore:", saveErr);
                                }
                            }

                            // Exit SSE reading loop
                            return;
                        }

                        if (data.type === 'error') {
                            clearTimeout(timeoutId);
                            throw new Error(data.error);
                        }
                    }
                }
            } catch (err: any) {
                clearTimeout(timeoutId);
                console.error("Analysis Failed", err);
                const errMsg = humanError(err);
                setAnalysisState({
                    stage: 'error',
                    progress: 0,
                    message: errMsg
                });
                setError(errMsg);

                // Mark all pending as failed if crash
                setFileResults(prev => prev.map(f =>
                    f.status === 'analyzing' || f.status === 'pending'
                        ? { ...f, status: 'failed', error: errMsg }
                        : f
                ));
            }
        } catch (err: any) {
            console.error("Analysis Failed", err);
            const errMsg = humanError(err);
            setAnalysisState({
                stage: 'error',
                progress: 0,
                message: errMsg
            });
            setError(errMsg);

            setFileResults(prev => prev.map(f =>
                f.status === 'analyzing' || f.status === 'pending'
                    ? { ...f, status: 'failed', error: errMsg }
                    : f
            ));
        }
    };

    function humanError(e: unknown): string {
        if (!e) return "Unknown error";
        if (typeof e === "string") return e;

        const anyE = e as any;
        const msg =
            anyE?.message ||
            anyE?.error?.message ||
            anyE?.details?.error?.message ||
            anyE?.details?.message ||
            anyE?.response?.data?.error ||
            anyE?.response?.data?.message ||
            anyE?.response?.data?.details?.error?.message;

        if (msg) return String(msg);

        try {
            return JSON.stringify(e);
        } catch {
            return "Unknown error";
        }
    }

    const currentData = dataset?.files.flatMap(f => f.data) || [];

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center p-20 text-center">
                <div className="p-4 bg-red-100 rounded-full mb-4 text-red-600">
                    <AlertTriangle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Analysis Failed</h2>
                <p className="text-slate-500 mb-6 max-w-md">{error}</p>
                <button
                    onClick={runAnalysis}
                    className="px-6 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-700 transition"
                >
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-700 relative">
            {/* Progress Indicator */}
            <AnalysisProgress state={analysisState} />

            {/* Control Bar */}
            <div className="flex justify-between items-center bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-4">
                    <h2 className="text-xl font-black text-slate-900 tracking-tight pl-2">
                        {dataset?.name || 'Audit Dashboard'}
                    </h2>
                    {/* Divider */}
                    <div className="h-6 w-px bg-slate-200"></div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => setViewMode('DASHBOARD')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${viewMode === 'DASHBOARD'
                                ? 'bg-slate-900 text-white shadow-md'
                                : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                                }`}
                        >
                            Dashboard
                        </button>
                        <button
                            onClick={() => setViewMode('RAW_DATA')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${viewMode === 'RAW_DATA'
                                ? 'bg-slate-900 text-white shadow-md'
                                : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                                }`}
                        >
                            <TableIcon className="w-3 h-3" /> Raw Data
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Export Button */}
                    <button
                        onClick={() => {
                            if (analysisResult) {
                                exportAnalysisToPDF(analysisResult, { includeCharts: true });
                                trackUserAction({
                                    actionType: 'csv_export_pdf',
                                    contentType: 'csv_report',
                                    contentData: {
                                        fileName: dataset?.name || 'analysis',
                                        score: typeof analysisResult.integrated_score === 'number'
                                            ? analysisResult.integrated_score
                                            : analysisResult.integrated_score?.displayScore
                                    }
                                });
                            }
                        }}
                        disabled={!analysisResult || isLoading}
                        className="px-4 py-2 bg-slate-900 text-white rounded-full font-bold hover:bg-slate-700 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Export PDF Report"
                    >
                        <Download className="w-4 h-4" />
                        <span className="hidden sm:inline">Export</span>
                    </button>

                    <button
                        onClick={() => setShowAudioConsole(true)}
                        disabled={isLoading}
                        className="p-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-full transition-colors disabled:opacity-50"
                        title="Live Audio Analysis"
                    >
                        <Mic className="w-5 h-5" />
                    </button>
                    <button
                        onClick={runAnalysis}
                        disabled={isLoading}
                        className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-full transition-colors disabled:opacity-50"
                        title="Re-run Analysis"
                    >
                        <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Modals */}
            {showAudioConsole && (
                <LiveAudioConsole
                    language={language}
                    dataset={dataset}
                    onClose={() => setShowAudioConsole(false)}
                />
            )}

            {/* Partial Results Panel (if some failed) */}
            <div className="px-4">
                <PartialResultsPanel
                    results={fileResults}
                    onRetry={(fileName) => {
                        // TODO: Implement single file retry if needed, currently just re-runs checks
                        alert("Retry logic for single file not yet implemented locally. Please re-run full analysis or use partial results.");
                    }}
                    onContinue={() => {
                        // Just hide the error/warning if user wants to accept partials
                        // In this current flow, partials are already shown, so this might just be "Dismiss"
                        // But for now, it's just a visual helper
                    }}
                />
            </div>

            {/* Main Content Area */}
            <div className="min-h-[600px]">
                {isLoading && !analysisResult ? (
                    <div className="flex flex-col items-center justify-center p-20 h-[600px]">
                        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
                        <h3 className="text-xl font-black text-slate-900 mb-2">Analyzing Data Points...</h3>
                        <p className="text-slate-400 font-medium mb-8">{analysisState.message}</p>

                        {/* File Progress List */}
                        <div className="w-full max-w-md">
                            <FileProgressList files={fileResults} />
                        </div>
                    </div>
                ) : viewMode === 'RAW_DATA' ? (
                    <MultiFileDataTable files={dataset?.files || []} />
                ) : (
                    <ErrorBoundary>
                        <FeedbackWrapper
                            data={analysisResult}
                            context={`CSV Analysis: ${dataset?.name || 'Dataset'}`}
                            type="csv_analysis"
                            isAnalysisComplete={analysisState.stage === 'complete'}
                            scope={userProfile?.activeWorkspaceId ? 'workspace' : 'user'}
                            workspaceId={userProfile?.activeWorkspaceId || userProfile?.defaultWorkspaceId}
                            fileName={dataset?.name}
                            className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm"
                        >
                            <AuditAnalysisDashboard
                                data={analysisResult}
                                isLoading={isLoading}
                            />
                        </FeedbackWrapper>
                    </ErrorBoundary>
                )}
            </div>
        </div>
    );
};
