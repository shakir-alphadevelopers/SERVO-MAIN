import React, { useEffect, useState } from 'react';
import { Dataset, AnalysisLanguage, AdPilotAnalysis } from '@/types';
import { useUserProfile } from '@/hooks/useUserProfile';
import { AnalysisView as AuditAnalysisDashboard } from '@/components/features/analysis/AuditAnalysisDashboard';
import { LiveAudioConsole } from '@/components/templates/LiveAudioConsole';
import { MultiFileDataTable } from '@/components/features/analysis/MultiFileDataTable';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AlertTriangle, CheckCircle, Clock, Loader2, Mic, RefreshCw, Table as TableIcon, XCircle, Download, Zap, Info } from 'lucide-react';
import { exportAnalysisToPDF } from '@/utils/pdfExport';
import { exportToCSV } from '@/utils/csvHelper';
import { analytics } from '@/utils/analytics';
import { auth } from '@/services/core/firebase';
import { ActionCenter } from './ActionCenter';
import { preprocessForAI, generateEntityMap } from '@/services/api/dataPreprocessor';

interface FileAnalysisResult {
    fileName: string;
    status: 'pending' | 'analyzing' | 'success' | 'failed' | 'retrying';
    data?: any;
    error?: string;
    retryCount?: number;
}

interface AnalysisState {
    stage: 'idle' | 'local' | 'batch' | 'synthesis' | 'complete' | 'error';
    progress: number;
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
                    <h4 className="font-bold text-amber-900 mb-2">Partial Analysis Complete</h4>
                    <p className="text-sm text-amber-800 mb-3">
                        {success.length} of {results.length} files analyzed successfully.
                        {failed.length} file{failed.length > 1 ? 's' : ''} failed.
                    </p>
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
                    <div className="flex-shrink-0">
                        {file.status === 'success' && <CheckCircle className="w-5 h-5 text-emerald-500" />}
                        {file.status === 'analyzing' && <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />}
                        {file.status === 'retrying' && <RefreshCw className="w-5 h-5 text-amber-500 animate-spin" />}
                        {file.status === 'failed' && <XCircle className="w-5 h-5 text-rose-500" />}
                        {file.status === 'pending' && <Clock className="w-5 h-5 text-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">{file.fileName}</div>
                        <div className="text-xs text-slate-500">
                            {file.status === 'retrying' && `Retry ${file.retryCount || 0}...`}
                            {file.status === 'analyzing' && 'Analyzing...'}
                            {file.status === 'success' && 'Complete'}
                            {file.status === 'failed' && (file.error || 'Failed')}
                            {file.status === 'pending' && 'Waiting...'}
                        </div>
                    </div>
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

// Progress indicator component
const AnalysisProgress: React.FC<{ state: AnalysisState }> = ({ state }) => {
    if (state.stage === 'idle' || state.stage === 'complete') return null;

    const stageIcons = { local: '📊', batch: '🤖', synthesis: '🔮', error: '❌' };
    const stageLabels = { local: 'Calculating Metrics', batch: 'AI Analysis', synthesis: 'Synthesizing Insights', error: 'Error' };

    return (
        <div className="fixed bottom-8 right-8 z-50 bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 min-w-[320px] animate-in slide-in-from-bottom-4">
            <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">{stageIcons[state.stage as keyof typeof stageIcons] || '⏳'}</span>
                <div className="flex-1">
                    <h3 className="font-bold text-slate-900">{stageLabels[state.stage as keyof typeof stageLabels] || 'Processing'}</h3>
                    <p className="text-xs text-slate-500">{state.message}</p>
                </div>
                {state.stage !== 'error' && <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />}
            </div>
            {state.stage !== 'error' && (
                <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-600">
                        <span>{state.progress}%</span>
                        {state.filesTotal !== undefined && <span>{state.filesComplete || 0}/{state.filesTotal} files</span>}
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500 ease-out" style={{ width: `${state.progress}%` }} />
                    </div>
                </div>
            )}
            <div className="flex gap-2 mt-4">
                {['local', 'batch', 'synthesis'].map((stage, idx) => (
                    <div
                        key={stage}
                        className={`flex-1 h-1 rounded-full transition-all ${state.stage === stage ? 'bg-indigo-500' : state.progress > (idx + 1) * 33 ? 'bg-emerald-500' : 'bg-slate-200'}`}
                    />
                ))}
            </div>
        </div>
    );
};

interface MetaAnalysisViewProps {
    dataset: Dataset | null;
    language: AnalysisLanguage;
    onLanguageChange: (lang: AnalysisLanguage) => void;
}

// Helper functions for metric correction
export function correctAIMetricsInText(
    text: string,
    correctMetrics: { conversions: number; ctr: number; cpa: number; cpc: number; spend: number; revenue: number; roas: number },
    incorrectMetrics: { conversions?: number; ctr?: number; cpa?: number }
): string {
    if (!text) return text;
    let corrected = text;

    if (incorrectMetrics.conversions && incorrectMetrics.conversions > correctMetrics.conversions * 10) {
        const incorrectFormatted = incorrectMetrics.conversions.toLocaleString();
        const incorrectPlain = String(incorrectMetrics.conversions);
        const correctFormatted = correctMetrics.conversions.toLocaleString();
        corrected = corrected
            .replace(new RegExp(`${incorrectFormatted}\\s*conversions`, 'gi'), `${correctFormatted} conversions`)
            .replace(new RegExp(`${incorrectPlain}\\s*conversions`, 'gi'), `${correctFormatted} conversions`)
            .replace(new RegExp(`${incorrectFormatted}\\s*purchases`, 'gi'), `${correctFormatted} purchases`)
            .replace(new RegExp(`${incorrectPlain}\\s*purchases`, 'gi'), `${correctFormatted} purchases`);
    }

    if (incorrectMetrics.ctr && incorrectMetrics.ctr > 10 && correctMetrics.ctr < 10) {
        const incorrectCtr = incorrectMetrics.ctr.toFixed(2);
        const correctCtr = correctMetrics.ctr.toFixed(2);
        corrected = corrected
            .replace(new RegExp(`${incorrectCtr}%?\\s*CTR`, 'gi'), `${correctCtr}% CTR`)
            .replace(new RegExp(`CTR[^0-9]*${incorrectCtr}%?`, 'gi'), `CTR of ${correctCtr}%`);
    }

    if (incorrectMetrics.cpa && incorrectMetrics.cpa < 1 && correctMetrics.cpa > 1) {
        const incorrectCpa = incorrectMetrics.cpa.toFixed(2);
        const correctCpa = correctMetrics.cpa.toFixed(2);
        corrected = corrected
            .replace(new RegExp(`€${incorrectCpa}\\s*CPA`, 'gi'), `€${correctCpa} CPA`)
            .replace(new RegExp(`\\$${incorrectCpa}\\s*CPA`, 'gi'), `€${correctCpa} CPA`)
            .replace(new RegExp(`CPA[^0-9]*€?\\$?${incorrectCpa}`, 'gi'), `CPA of €${correctCpa}`);
    }

    return corrected;
}

function correctMetricsInObject(obj: any, correctMetrics: any, incorrectMetrics: any): any {
    if (!obj) return obj;
    if (typeof obj === 'string') return correctAIMetricsInText(obj, correctMetrics, incorrectMetrics);
    if (Array.isArray(obj)) return obj.map(item => correctMetricsInObject(item, correctMetrics, incorrectMetrics));
    if (typeof obj === 'object') {
        const corrected: any = {};
        for (const key of Object.keys(obj)) {
            corrected[key] = correctMetricsInObject(obj[key], correctMetrics, incorrectMetrics);
        }
        return corrected;
    }
    return obj;
}

export const MetaAnalysisView: React.FC<MetaAnalysisViewProps> = ({ dataset, language, onLanguageChange }) => {
    const { profile: userProfile } = useUserProfile();
    const [analysisResult, setAnalysisResult] = useState<AdPilotAnalysis | null>(null);
    const [fileResults, setFileResults] = useState<FileAnalysisResult[]>([]);
    const [analysisState, setAnalysisState] = useState<AnalysisState>({ stage: 'idle', progress: 0, message: '' });
    const isLoading = analysisState.stage === 'local' || analysisState.stage === 'batch' || analysisState.stage === 'synthesis';
    const [error, setError] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'DASHBOARD' | 'RAW_DATA' | 'ACTION_CENTER'>('DASHBOARD');
    const [showAudioConsole, setShowAudioConsole] = useState(false);

    // Phase 4: Strategic Filtering Integration
    const [strategicFilter, setStrategicFilter] = useState<{ ids: string[], title: string } | null>(null);

    const handleNavigateToActionCenter = (actionIds: string[], strategicTitle: string) => {
        setStrategicFilter({ ids: actionIds, title: strategicTitle });
        setViewMode('ACTION_CENTER');
    };

    const handleClearFilter = () => {
        setStrategicFilter(null);
    };

    useEffect(() => {
        console.log("MetaAnalysisView Loaded", { dataset: !!dataset, profile: !!userProfile });
        if (dataset && !analysisResult && userProfile?.uid) {
            runAnalysis();
        }
    }, [dataset, language, userProfile?.uid]);

    const runAnalysis = async () => {
        if (!dataset) return;

        setFileResults(dataset.files.map(f => ({ fileName: f.name, status: 'pending' })));
        setAnalysisState({ stage: 'local', progress: 5, message: 'Calculating local metrics...', filesTotal: dataset.files.length });
        setError(null);

        await executeAnalysis(dataset.files);
    };

    const retryFile = async (fileName: string) => {
        const file = dataset?.files.find(f => f.name === fileName);
        if (!file || !userProfile?.uid) return;

        // Set to retrying
        setFileResults(prev => prev.map(f => f.fileName === fileName ? { ...f, status: 'retrying', retryCount: (f.retryCount || 0) + 1 } : f));

        // Execute single file analysis
        await executeAnalysis([file], true);
    };

    const dismissErrors = () => {
        // Remove failed files from the view logic or just let the user continue with what we have
        // For now, we will just proceed with the current analysisResult which should already be populated from the successful files
        // If analysisResult is null (because everything failed initially), we might need to rely on local results

        // If we have partial results in analysisResult, we are good. 
        // We just need to hide the error panel? The error panel hides if there are no failed files? 
        // No, we want to keep the failed files in the list but maybe hide the "Partial Analysis" banner?
        // Actually, the request says "Continue with X Successful Files".
        // Implementation: We can just clear the 'failed' status from fileResults effectively "ignoring" them for the banner
        // OR we can add a 'dismissed' state.

        // Simpler approach: Filter out failed files from the lists so they don't show as failed anymore
        setFileResults(prev => prev.filter(f => f.status !== 'failed'));
    };

    const executeAnalysis = async (filesToAnalyze: typeof dataset.files, isRetry = false) => {
        if (!dataset) return;

        try {
            if (!userProfile?.uid) throw new Error("User profile not loaded");
            const finalWorkspaceId = userProfile?.activeWorkspaceId || userProfile?.defaultWorkspaceId;
            if (!finalWorkspaceId) throw new Error("No active workspace");

            // STAGE 1: LOCAL (Only run if not a retry or if we lack local results)
            let masterLocalResult = analysisResult;
            let isSameCampaignDetected = true;

            if (!isRetry || !masterLocalResult) {
                const { calculateLocalAudit } = await import('@/services/api/csvGeminiService');

                console.log('📊 Meta data: treating as same-campaign (dimensional views)');

                // ✅ FIX: Find anchor file - preferably DIM_TIME or Creative Performance
                const anchorFile = dataset.files.find(f =>
                    f.type === 'DIM_TIME' || f.name.includes('Anchor') || f.name.includes('Creative') || f.name.includes('Time')
                ) || dataset.files[0];

                const firstFileRows = anchorFile.data;

                // Smart preprocessing - for logging and AI (aggregates if > 500 rows)
                const preprocessed = preprocessForAI(firstFileRows, anchorFile.type, true);

                console.log('📊 Preprocessing result:', {
                    anchorFile: anchorFile.name,
                    originalRows: preprocessed.meta.originalRowCount,
                    processedRows: preprocessed.meta.processedRowCount,
                    wasAggregated: preprocessed.meta.wasAggregated,
                    dimensionType: preprocessed.meta.dimensionType,
                    anomaliesFound: preprocessed.anomalies.length,
                    trendsFound: preprocessed.trends.length
                });

                // ✅ FIX: Local metrics from ORIGINAL data (not aggregated)
                // Aggregated data goes only to AI, not to local calculations
                const masterCsvText = exportToCSV(firstFileRows);
                masterLocalResult = calculateLocalAudit(masterCsvText);

                // 🔍 DEBUG: Log full metrics for awareness campaign debugging
                const km = masterLocalResult.key_metrics;
                const conversions = parseFloat(String(km.conversions).replace(/[^0-9.-]/g, '')) || 0;
                const isAwarenessCampaign = conversions === 0;

                console.log('📊 Local metrics calculated:', {
                    displayMode: 'meta-dimensional',
                    spend: masterLocalResult.key_metrics.spend,
                    conversions: km.conversions,
                    cpa: km.cpa,
                    ctr: km.ctr,
                    cpm: km.cpm,
                    roas: km.roas,
                    isAwarenessCampaign,
                    isSameCampaign: isSameCampaignDetected,
                    scoreValue: masterLocalResult.integrated_score
                });

                if (!isRetry) {
                    setAnalysisResult(masterLocalResult);
                    setAnalysisState({
                        stage: 'batch',
                        progress: 15,
                        message: 'Analyzing dimensions with AI...',
                        filesComplete: 0,
                        filesTotal: dataset.files.length
                    });
                    setFileResults(prev => prev.map(f => ({ ...f, status: 'analyzing' })));
                }
            }

            if (!masterLocalResult) {
                throw new Error("Failed to calculate local metrics");
            }

            if (!isRetry) {
                analytics.trackFeature('meta_analysis', 'started', {
                    fileCount: dataset.files.length,
                    totalFiles: dataset.files.length,
                    language: language,
                    workspaceId: finalWorkspaceId
                });
            }

            // STAGE 2: BATCH ANALYSIS
            const FUNCTIONS_BASE = (import.meta as any).env.VITE_FUNCTIONS_BASE_URL ||
                "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

            const requestId = `batch_meta_${Date.now()}`;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 600_000);

            try {
                const currentUser = auth.currentUser;
                if (!currentUser) throw new Error("Not authenticated. Please log in again.");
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
                        entityMap: dataset.campaignStructure ? generateEntityMap(dataset.campaignStructure) : null,
                        // ✅ FIX: Pass dimension type and context to AI
                        files: filesToAnalyze.map(f => {
                            const p = preprocessForAI(f.data, f.type, true);
                            return {
                                name: f.name,
                                csvText: exportToCSV(p.rows),
                                _preprocessMeta: {
                                    dimensionType: p.meta.dimensionType,
                                    aiContextNote: p.meta.aiContextNote,
                                    isSameCampaignDimensionalView: true,
                                    originalRowCount: p.meta.originalRowCount,
                                    wasAggregated: p.meta.wasAggregated
                                }
                            };
                        })
                    }),
                    signal: controller.signal
                });

                if (!response.ok) throw new Error(`HTTP ${response.status}`);

                const reader = response.body?.getReader();
                const decoder = new TextDecoder();
                let buffer = '';

                while (reader) {
                    const { done, value } = await reader.read();
                    if (done) break;

                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split('\n');
                    buffer = lines.pop() || '';

                    for (const line of lines) {
                        if (!line.startsWith('data: ')) continue;

                        const data = JSON.parse(line.replace('data: ', ''));

                        if (data.type === 'progress') {
                            setAnalysisState({
                                stage: data.stage as any,
                                progress: data.progress,
                                message: data.message,
                                filesComplete: isRetry ? undefined : data.completedSteps, // Don't mess up total progress on retry
                                filesTotal: isRetry ? undefined : data.totalSteps
                            });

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
                            const successes = batchData.results || [];
                            const failures = batchData.failures || [];

                            if (batchData.synthesis) {
                                console.log('Cross-dimensional synthesis:', batchData.synthesis);
                            }

                            setFileResults(prev => prev.map(f => {
                                const success = successes.find((s: any) => s.file_name === f.fileName);
                                if (success) return { ...f, status: 'success', data: success };
                                const fail = failures.find((fail: any) => fail.fileName === f.fileName);
                                // Only update to failed if it was part of THIS batch
                                if (filesToAnalyze.find(fa => fa.name === f.fileName)) {
                                    if (fail) return { ...f, status: 'failed', error: fail.error };
                                    // If it was in this batch but not in success or failure, it's weird, but assume failure?
                                    // Or maybe it's waiting?
                                }
                                return f;
                            }));

                            // Re-aggregate ALL successes (past and present)
                            const currentSuccessFiles = fileResults.filter(f => f.status === 'success').map(f => f.data).filter(Boolean);
                            const newSuccesses = successes.filter((s: any) => !currentSuccessFiles.find((c: any) => c?.file_name === s.file_name));
                            const allSuccesses = [...currentSuccessFiles, ...newSuccesses];

                            analytics.trackFeature('meta_analysis', 'completed', {
                                fileCount: filesToAnalyze.length,
                                successfulFiles: successes.length,
                                failedFiles: failures.length,
                                language: language,
                                workspaceId: finalWorkspaceId
                            });

                            const { synthesizeReports } = await import('@/services/api/csvGeminiService');

                            if (allSuccesses.length === 0) {
                                setAnalysisState({ stage: 'error', progress: 0, message: "All files failed analysis." });
                                return;
                            }

                            if (successes.length === 0) {
                                setAnalysisState({ stage: 'error', progress: 0, message: "All files failed analysis." });
                                return;
                            }

                            setAnalysisState({
                                stage: 'synthesis',
                                progress: 90,
                                message: 'Finalizing results...',
                                filesComplete: allSuccesses.length,
                                filesTotal: dataset.files.length
                            });

                            const extractDimension = (fileName: string): string => {
                                if (!fileName) return 'Unknown';
                                const matches = fileName.match(/(Age|Device|Gender|Platform|Placement|Time|Daily|Day)/gi);
                                if (!matches || matches.length === 0) return 'Unknown';
                                const primary = matches[matches.length - 1];
                                return primary.charAt(0).toUpperCase() + primary.slice(1).toLowerCase();
                            };

                            const isSameCampaign = isSameCampaignDetected;

                            const validReports = successes.filter((report: any) =>
                                !report.partial && !report.error_type && (report.integrated_score ?? 0) > 0
                            );

                            if (validReports.length === 0) {
                                console.warn('⚠️ All reports failed validation, using all successes');
                            }

                            const reportsToSynthesize = validReports.length > 0 ? validReports : allSuccesses;

                            const anchorReport = reportsToSynthesize.find((r: any) =>
                                (r.file_name?.includes('Anchor') || r.file_name?.includes('Creative Performance')) && !r.partial
                            ) || reportsToSynthesize.find((r: any) => !r.partial && r.deepInsights?.length > 0)
                                || reportsToSynthesize[0];

                            const isFallbackAnchor = anchorReport &&
                                !(anchorReport.file_name?.includes('Anchor') || anchorReport.file_name?.includes('Creative Performance'));

                            console.log('🎯 Anchor report:', {
                                fileName: anchorReport?.file_name,
                                hasScore: !!anchorReport?.integrated_score,
                                scoreValue: anchorReport?.integrated_score?.displayScore || anchorReport?.integrated_score,
                                insightsCount: anchorReport?.deepInsights?.length || 0,
                                gridCount: anchorReport?.strategic_grid?.length || 0,
                                hasVerdict: !!anchorReport?.executive_verdict?.headline
                            });

                            const dimensions = reportsToSynthesize.map((r: any) =>
                                extractDimension(r.file_name || r._meta?.fileName || '')
                            );

                            console.log('📊 Synthesis preparation:', {
                                isSameCampaign,
                                totalReports: reportsToSynthesize.length,
                                dimensions,
                                filteredOut: allSuccesses.length - reportsToSynthesize.length
                            });

                            // STAGE 3: SYNTHESIS
                            let finalPayload: any = null;
                            let synthesisResult = batchData.synthesis;

                            if (typeof synthesisResult === 'string') {
                                try {
                                    synthesisResult = JSON.parse(synthesisResult);
                                } catch (e) {
                                    console.warn('Failed to parse batch synthesis JSON', e);
                                    synthesisResult = null;
                                }
                            }

                            if (synthesisResult && !synthesisResult.executive_verdict && synthesisResult.executiveSummary) {
                                synthesisResult.executive_verdict = {
                                    headline: "Synthesis Insights",
                                    summary: synthesisResult.executiveSummary,
                                    micro_bridge: "Cross-dimensional Analysis"
                                };
                            }

                            // Handle array response from backend
                            if (Array.isArray(synthesisResult)) {
                                console.log('⚠️ Synthesis is array, using first item');
                                synthesisResult = synthesisResult[0];
                            }

                            if (synthesisResult && (synthesisResult.error || (!synthesisResult.executive_verdict && !synthesisResult.executiveSummary))) {
                                console.warn('⚠️ Synthesis invalid or error:', synthesisResult);
                                synthesisResult = null;
                            }

                            const fmt = (val: number, type: 'currency' | 'percent' | 'number') => {
                                if (type === 'currency') return '€' + (val || 0).toFixed(2);
                                if (type === 'percent') return (val || 0).toFixed(2) + '%';
                                return (val || 0).toLocaleString();
                            };

                            if (synthesisResult) {
                                console.log('✅ Using synthesis from batch response');

                                let finalKeyMetrics = masterLocalResult.key_metrics;

                                if (isSameCampaign && reportsToSynthesize[0]?.truthMetrics) {
                                    finalKeyMetrics = { ...masterLocalResult.key_metrics };
                                    const tm = { spend: 0, roas: 0 };
                                    const localSpend = parseFloat(String(masterLocalResult.key_metrics.spend).replace(/[^0-9.-]/g, '')) || 0;
                                    if (tm.spend > 0 && Math.abs(tm.spend - localSpend) / (localSpend || 1) > 0.01) {
                                        finalKeyMetrics.spend = fmt(tm.spend, 'currency');
                                    }
                                    const localRoas = parseFloat(String(masterLocalResult.key_metrics.roas).replace(/[^0-9.-]/g, '')) || 0;
                                    if (tm.roas > 0 && (localRoas === 0 || Math.abs(tm.roas - localRoas) / (localRoas || 1) > 0.01)) {
                                        finalKeyMetrics.roas = fmt(tm.roas, 'number') + 'x';
                                    }
                                    console.log('✅ Using preserved local metrics (all 7 fields):', finalKeyMetrics);
                                }

                                const finalVerdict = anchorReport?.executive_verdict?.headline
                                    ? {
                                        ...anchorReport.executive_verdict,
                                        summary: anchorReport.executive_verdict.summary || synthesisResult.executiveSummary
                                    }
                                    : {
                                        headline: "Synthesis Insights",
                                        sub_headline: `${reportsToSynthesize.length} dimensions analyzed`,
                                        summary: synthesisResult.executiveSummary || 'Cross-dimensional analysis complete.',
                                        micro_bridge: synthesisResult.singleBestOpportunity?.substring(0, 60) || "Cross-dimensional Analysis"
                                    };

                                const finalIntegratedScore = anchorReport?.integrated_score?.displayScore !== undefined
                                    ? anchorReport.integrated_score
                                    : anchorReport?.integrated_score || masterLocalResult.integrated_score;

                                const finalDeepInsights = (anchorReport?.deepInsights?.length > 0)
                                    ? anchorReport.deepInsights
                                    : masterLocalResult.deepInsights || [];

                                // PHASE 5: Backend Integration
                                // Helper to inject context if missing
                                const injectContext = (actions: any[], adAccountId: string) => {
                                    if (!actions || !Array.isArray(actions)) return [];
                                    return actions.map(action => {
                                        if (!action.context) action.context = {};

                                        // Inject adAccountId if missing
                                        if (!action.context.ad_account_id || action.context.ad_account_id === 'MISSING_REQUIRES_FRONTEND_INJECTION') {
                                            action.context.ad_account_id = adAccountId;
                                        }

                                        // Inject defaults
                                        action.context.campaign_id = action.context.campaign_id || action.target?.campaign_id || 'unknown';
                                        action.context.campaign_name = action.context.campaign_name || action.target?.campaign_name || 'Unknown Campaign';
                                        action.context.budget_level = action.context.budget_level || 'campaign';
                                        action.context.budget_optimization = action.context.budget_optimization || 'CBO';

                                        return action;
                                    });
                                };

                                const finalStrategicGrid = (anchorReport?.strategic_grid?.length > 0)
                                    ? anchorReport.strategic_grid
                                    : masterLocalResult.strategic_grid || [];

                                let finalSuggestedActions = (anchorReport?.suggested_actions?.length > 0)
                                    ? anchorReport.suggested_actions
                                    : [];

                                // Apply injection
                                if (finalSuggestedActions.length > 0 && dataset?.id) {
                                    finalSuggestedActions = injectContext(finalSuggestedActions, dataset.id);
                                    console.log('💉 Injected ad_account_id into actions:', dataset.id);
                                }

                                console.log('📊 Final payload composition:', {
                                    scoreType: typeof finalIntegratedScore,
                                    scoreValue: finalIntegratedScore?.displayScore || finalIntegratedScore,
                                    insightsCount: finalDeepInsights.length,
                                    gridCount: finalStrategicGrid.length,
                                    actionsCount: finalSuggestedActions.length,
                                    verdictHeadline: finalVerdict.headline?.substring(0, 50)
                                });

                                finalPayload = {
                                    ...masterLocalResult,
                                    key_metrics: finalKeyMetrics,
                                    executive_verdict: finalVerdict,
                                    strategic_grid: finalStrategicGrid,
                                    deepInsights: finalDeepInsights,
                                    suggested_actions: finalSuggestedActions,
                                    trends: (anchorReport?.trends?.length > 0) ? anchorReport.trends : (masterLocalResult.trends || []),
                                    integrated_score: finalIntegratedScore,
                                    score_breakdown: anchorReport?.score_breakdown || masterLocalResult.score_breakdown,
                                    _meta: {
                                        requestId: anchorReport?._meta?.requestId,
                                        batchSummary: batchData.summary,
                                        isSameCampaign,
                                        dimensions,
                                        source: 'META',
                                        anchorFile: anchorReport?.file_name,
                                        isFallbackAnchor,
                                        synthesisAvailable: !!synthesisResult
                                    }
                                };

                            } else if (reportsToSynthesize.length > 1) {
                                const region = language === 'LV' ? 'Latvia' : undefined;

                                const synthesized = await synthesizeReports({
                                    reports: reportsToSynthesize,
                                    creative: true,
                                    isSameCampaign,
                                    dimensions,
                                    enableSearch: true,
                                    region
                                });

                                let finalKeyMetrics = masterLocalResult.key_metrics;

                                if (isSameCampaign) {
                                    finalKeyMetrics = { ...masterLocalResult.key_metrics };
                                    const tm = null;
                                    if (tm) {
                                        const localSpend = parseFloat(String(masterLocalResult.key_metrics.spend).replace(/[^0-9.-]/g, '')) || 0;
                                        if ((tm as any).spend > 0 && Math.abs((tm as any).spend - localSpend) / localSpend > 0.01) {
                                            finalKeyMetrics.spend = fmt((tm as any).spend, 'currency');
                                        }
                                        const localRoas = parseFloat(String(masterLocalResult.key_metrics.roas).replace(/[^0-9.-]/g, '')) || 0;
                                        if ((tm as any).roas > 0 && localRoas === 0) {
                                            finalKeyMetrics.roas = fmt((tm as any).roas, 'number') + 'x';
                                        }
                                    }
                                    console.log('✅ Using preserved local metrics [Synthesis call]:', finalKeyMetrics);
                                }

                                const finalVerdict = anchorReport?.executive_verdict?.headline
                                    ? anchorReport.executive_verdict
                                    : synthesized.executive_verdict || { headline: 'Analysis Complete', summary: '' };

                                const finalIntegratedScore = anchorReport?.integrated_score?.displayScore !== undefined
                                    ? anchorReport.integrated_score
                                    : synthesized.integrated_score || masterLocalResult.integrated_score;

                                const finalDeepInsights = (anchorReport?.deepInsights?.length > 0)
                                    ? anchorReport.deepInsights
                                    : synthesized.deepInsights || [];

                                const finalStrategicGrid = (anchorReport?.strategic_grid?.length > 0)
                                    ? anchorReport.strategic_grid
                                    : synthesized.strategic_grid || [];

                                finalPayload = {
                                    ...masterLocalResult,
                                    key_metrics: finalKeyMetrics,
                                    executive_verdict: finalVerdict,
                                    strategic_grid: finalStrategicGrid,
                                    deepInsights: finalDeepInsights,
                                    trends: (anchorReport?.trends?.length > 0) ? anchorReport.trends : (synthesized.trends || masterLocalResult.trends || []),
                                    suggested_actions: anchorReport?.suggested_actions || [],
                                    integrated_score: finalIntegratedScore,
                                    score_breakdown: anchorReport?.score_breakdown || masterLocalResult.score_breakdown,
                                    _meta: {
                                        ...synthesized._meta,
                                        batchSummary: batchData.summary,
                                        isSameCampaign,
                                        dimensions,
                                        source: 'META',
                                        anchorFile: anchorReport?.file_name
                                    }
                                };
                            } else if (allSuccesses.length === 1) {
                                const singleResult = allSuccesses[0];
                                finalPayload = {
                                    ...masterLocalResult,
                                    ...singleResult,
                                    strategic_grid: Array.isArray(singleResult.strategic_grid) ? singleResult.strategic_grid : [],
                                    action_center: Array.isArray(singleResult.action_center) ? singleResult.action_center : [],
                                    trends: Array.isArray(singleResult.trends) ? singleResult.trends : masterLocalResult.trends ?? [],
                                };
                            } else {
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

                            // Correct AI text with accurate metrics
                            if (finalPayload) {
                                const correctMetrics = {
                                    conversions: parseFloat(String(masterLocalResult.key_metrics.conversions).replace(/[^0-9.-]/g, '')) || 0,
                                    ctr: parseFloat(String(masterLocalResult.key_metrics.ctr).replace(/[^0-9.-]/g, '')) || 0,
                                    cpa: parseFloat(String(masterLocalResult.key_metrics.cpa).replace(/[^0-9.-]/g, '')) || 0,
                                    cpc: parseFloat(String(masterLocalResult.key_metrics.cpc).replace(/[^0-9.-]/g, '')) || 0,
                                    spend: parseFloat(String(masterLocalResult.key_metrics.spend).replace(/[^0-9.-]/g, '')) || 0,
                                    revenue: parseFloat(String(masterLocalResult.key_metrics.roas).replace(/[^0-9.-]/g, '')) || 0,
                                    roas: parseFloat(String(masterLocalResult.key_metrics.roas).replace(/[^0-9.-]/g, '')) || 0,
                                };

                                const tm = (typeof anchorReport !== 'undefined' ? anchorReport?.truthMetrics : undefined) ||
                                    (typeof reportsToSynthesize !== 'undefined' ? reportsToSynthesize[0]?.truthMetrics : undefined);
                                const incorrectMetrics = tm ? { conversions: tm.conversions, ctr: tm.ctr, cpa: tm.cpa } : {};

                                const shouldCorrect = tm && (
                                    (tm.conversions > correctMetrics.conversions * 10) ||
                                    (tm.ctr > 10 && correctMetrics.ctr < 10) ||
                                    (tm.cpa < 1 && correctMetrics.cpa > 1)
                                );

                                if (shouldCorrect) {
                                    console.log('🔧 Correcting AI metrics:', { incorrect: incorrectMetrics, correct: correctMetrics });
                                    if (finalPayload.executive_verdict) {
                                        finalPayload.executive_verdict = correctMetricsInObject(finalPayload.executive_verdict, correctMetrics, incorrectMetrics);
                                    }
                                    if (finalPayload.deepInsights) {
                                        finalPayload.deepInsights = correctMetricsInObject(finalPayload.deepInsights, correctMetrics, incorrectMetrics);
                                    }
                                    if (finalPayload.strategic_grid) {
                                        finalPayload.strategic_grid = correctMetricsInObject(finalPayload.strategic_grid, correctMetrics, incorrectMetrics);
                                    }
                                    if (finalPayload.suggested_actions) {
                                        finalPayload.suggested_actions = correctMetricsInObject(finalPayload.suggested_actions, correctMetrics, incorrectMetrics);
                                    }
                                }

                                if (finalPayload?.executive_verdict) {
                                    const km = masterLocalResult.key_metrics;
                                    finalPayload.executive_verdict.sub_headline =
                                        `${km.conversions} conversions at ${km.cpa} CPA | ${km.spend} spend | ${km.ctr} CTR`;
                                }
                            }

                            setAnalysisResult(finalPayload);

                            setAnalysisState({
                                stage: 'complete',
                                progress: 100,
                                message: 'Analysis complete!',
                                filesComplete: allSuccesses.length,
                                filesTotal: dataset.files.length
                            });

                            // Save to Firestore
                            if (finalPayload && userProfile?.uid) {
                                try {
                                    const { saveAnalysisReport } = await import('@/services/core/dbService');
                                    await saveAnalysisReport(userProfile.uid, dataset, finalPayload);
                                    console.log("✅ Meta Analysis saved to Firestore.");
                                } catch (saveErr) {
                                    console.error("Failed to save Meta analysis:", saveErr);
                                }
                            }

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
                setAnalysisState({ stage: 'error', progress: 0, message: errMsg });
                setError(errMsg);
                setFileResults(prev => prev.map(f =>
                    f.status === 'analyzing' || f.status === 'pending' ? { ...f, status: 'failed', error: errMsg } : f
                ));
            }
        } catch (err: any) {
            console.error("Analysis Failed", err);
            const errMsg = humanError(err);

            if (!isRetry) {
                setAnalysisState({ stage: 'error', progress: 0, message: errMsg });
                setError(errMsg);
            } else {
                setAnalysisState(prev => ({ ...prev, stage: 'complete' }));
            }

            setFileResults(prev => prev.map(f =>
                f.status === 'analyzing' || f.status === 'pending' || f.status === 'retrying' ? { ...f, status: 'failed', error: errMsg } : f
            ));
        }
    };

    function humanError(e: unknown): string {
        if (!e) return "Unknown error";
        if (typeof e === "string") return e;
        const anyE = e as any;
        const msg = anyE?.message || anyE?.error?.message || anyE?.details?.error?.message ||
            anyE?.details?.message || anyE?.response?.data?.error || anyE?.response?.data?.message;
        if (msg) return String(msg);
        try { return JSON.stringify(e); } catch { return "Unknown error"; }
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center p-20 text-center">
                <div className="p-4 bg-red-100 rounded-full mb-4 text-red-600">
                    <AlertTriangle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Analysis Failed</h2>
                <p className="text-slate-500 mb-6 max-w-md">{error}</p>
                <button onClick={runAnalysis} className="px-6 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-700 transition">
                    Try Again
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-700 relative">
            <AnalysisProgress state={analysisState} />

            <div className="flex justify-between items-center bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-4">
                    <h2 className="text-xl font-black text-slate-900 tracking-tight pl-2">
                        {dataset?.name || 'Meta Audit Dashboard'}
                    </h2>
                    <div className="h-6 w-px bg-slate-200"></div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setViewMode('DASHBOARD')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${viewMode === 'DASHBOARD' ? 'bg-slate-900 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                        >
                            Dashboard
                        </button>
                        <button
                            onClick={() => setViewMode('ACTION_CENTER')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${viewMode === 'ACTION_CENTER' ? 'bg-amber-500 text-white shadow-md' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'}`}
                        >
                            <Zap className="w-3 h-3" /> Action Center
                            {(analysisResult as any)?.suggested_actions?.length > 0 && (
                                <span className="ml-1 px-1.5 py-0.5 bg-white/20 rounded-full text-[10px] font-black">
                                    {(analysisResult as any).suggested_actions.length}
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => setViewMode('RAW_DATA')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${viewMode === 'RAW_DATA' ? 'bg-slate-900 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                        >
                            <TableIcon className="w-3 h-3" /> Raw Data
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => analysisResult && exportAnalysisToPDF(analysisResult, { includeCharts: true })}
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

            {showAudioConsole && (
                <LiveAudioConsole language={language} dataset={dataset} onClose={() => setShowAudioConsole(false)} />
            )}

            <div className="px-4">
                <PartialResultsPanel
                    results={fileResults}
                    onRetry={retryFile}
                    onContinue={dismissErrors}
                />
            </div>

            <div className="min-h-[600px]">
                {isLoading && !analysisResult ? (
                    <div className="flex flex-col items-center justify-center p-20 h-[600px]">
                        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
                        <h3 className="text-xl font-black text-slate-900 mb-2">Analyzing Data Points...</h3>
                        <p className="text-slate-400 font-medium mb-8">{analysisState.message}</p>
                        <div className="w-full max-w-md">
                            <FileProgressList files={fileResults} />
                        </div>
                    </div>
                ) : viewMode === 'RAW_DATA' ? (
                    <MultiFileDataTable files={dataset?.files || []} />
                ) : viewMode === 'ACTION_CENTER' ? (
                    (() => {
                        const rawActions = (analysisResult as any)?.suggested_actions || [];
                        console.log('🎯 MetaAnalysisView → ActionCenter: Raw suggested_actions:', rawActions);

                        // Get campaign averages for benchmark comparisons
                        const kmForBenchmarks = analysisResult?.key_metrics;
                        const avgCtr = parseFloat(String(kmForBenchmarks?.ctr || '0').replace(/[^0-9.-]/g, '')) || 1.5;
                        const avgCpc = parseFloat(String(kmForBenchmarks?.cpc || '0').replace(/[^0-9.-]/g, '')) || 0.5;
                        const totalSpend = parseFloat(String(kmForBenchmarks?.spend || '0').replace(/[^0-9.-]/g, '')) || 1;

                        // Detect Currency
                        const spendStr = String(kmForBenchmarks?.spend || '');
                        const currencyMatch = spendStr.match(/^[£$€]/);
                        const detectedCurrency = currencyMatch ? currencyMatch[0] : (dataset?.currency || '€');

                        // Helper to find campaign name from structure
                        const findCampaignName = (campaignId: string): string => {
                            if (!campaignId) return 'Unknown Campaign';
                            if (dataset?.campaignStructure?.campaigns) {
                                const campaign = dataset.campaignStructure.campaigns.find(c => c.id === campaignId);
                                if (campaign) return campaign.name;
                            }
                            // Fallback to searching in files data if structure is missing
                            if (dataset?.files) {
                                for (const file of dataset.files) {
                                    const row = file.data.find((r: any) => r.campaign_id === campaignId || r.campaign_name === campaignId); // sometimes ID is in name field in bad CSVs
                                    if (row && row.campaign_name) return row.campaign_name;
                                }
                            }
                            return 'Unknown Campaign';
                        };

                        const transformedActions = rawActions.map((action: any, idx: number) => {
                            // Build metrics_evidence from action data or AI response
                            const metricsEvidence = action.metrics_evidence || (action.metrics ? {
                                ctr: action.metrics.ctr ? {
                                    value: parseFloat(action.metrics.ctr) || 0,
                                    benchmark: avgCtr,
                                    unit: '%' as const
                                } : undefined,
                                cpc: action.metrics.cpc ? {
                                    value: parseFloat(action.metrics.cpc) || 0,
                                    benchmark: avgCpc,
                                    unit: detectedCurrency
                                } : undefined,
                                spend: action.metrics.spend ? {
                                    value: parseFloat(action.metrics.spend) || 0,
                                    percent_of_total: totalSpend > 0 ? (parseFloat(action.metrics.spend) / totalSpend * 100) : 0,
                                    unit: detectedCurrency
                                } : undefined,
                                dimension_label: action.dimension_label || action.target?.campaign_name
                            } : undefined);

                            // Resolve Campaign Name
                            const campaignId = action.target?.campaign_id || action.campaign_id || action.context?.campaign_id;
                            const resolvedCampaignName = action.target?.campaign_name && action.target.campaign_name !== 'Unknown Campaign'
                                ? action.target.campaign_name
                                : findCampaignName(campaignId);

                            // Resolve Budget Parameters
                            // CRITICAL FIX: Normalize change_percent vs change_percentage
                            let changePercent = action.params?.change_percent || action.params?.change_percentage;
                            // If AI gave us a decimal (e.g. 0.2), convert to integer percent (20)
                            if (changePercent > 0 && changePercent < 1) changePercent = changePercent * 100;

                            const resolveBudgetInfo = (): { value: number, source: 'structure' | 'file_budget' | 'metrics_spend' | 'estimated_spend' | 'none' } => {
                                // 1. Trust explicit params first
                                if (action.params?.current_budget) return { value: parseFloat(String(action.params.current_budget).replace(/[^0-9.]/g, '')), source: 'structure' };

                                // 2. Try structure (most reliable)
                                if (dataset?.campaignStructure?.campaigns && campaignId) {
                                    const c = dataset.campaignStructure.campaigns.find(c => c.id === campaignId);
                                    if (c && (c.daily_budget || c.lifetime_budget)) {
                                        return { value: (parseInt(c.daily_budget || c.lifetime_budget || '0') / 100), source: 'structure' };
                                    }
                                }

                                // 3. deep search in files for specific budget columns
                                if (dataset?.files) {
                                    for (const file of dataset.files) {
                                        const row = file.data.find((r: any) =>
                                            r.campaign_id === campaignId ||
                                            r.campaign_name === campaignId ||
                                            r.id === campaignId
                                        );
                                        if (row) {
                                            if (row.daily_budget && parseFloat(row.daily_budget) > 0) return { value: parseFloat(row.daily_budget), source: 'file_budget' };
                                            if (row.lifetime_budget && parseFloat(row.lifetime_budget) > 0) return { value: parseFloat(row.lifetime_budget), source: 'file_budget' };
                                            if (row.budget && parseFloat(row.budget) > 0) return { value: parseFloat(row.budget), source: 'file_budget' };
                                        }
                                    }
                                }

                                // 4. Fallback: Metrics Spend (as proxy for budget if we assume full spend)
                                if (metricsEvidence?.spend?.value) return { value: metricsEvidence.spend.value, source: 'metrics_spend' };

                                // 5. Deep search for "amount_spent" in files as last resort
                                if (dataset?.files) {
                                    for (const file of dataset.files) {
                                        const row = file.data.find((r: any) =>
                                            r.campaign_id === campaignId ||
                                            r.campaign_name === campaignId
                                        );
                                        if (row && row.amount_spent) {
                                            return { value: parseFloat(row.amount_spent), source: 'estimated_spend' };
                                        }
                                        // Sometimes CSVs have "Spend" or "Cost"
                                        if (row && row['Spend']) return { value: parseFloat(row['Spend']), source: 'estimated_spend' };
                                        if (row && row['Cost']) return { value: parseFloat(row['Cost']), source: 'estimated_spend' };
                                    }
                                }

                                return { value: 0, source: 'none' };
                            };

                            const budgetInfo = resolveBudgetInfo();
                            const currentBudget = budgetInfo.value;
                            const budgetSource = budgetInfo.source;

                            if (currentBudget === 0 && ['ADJUST_BUDGET', 'SCALE_CAMPAIGN', 'INCREASE_BUDGET', 'DECREASE_BUDGET'].includes(action.action_type || action.type)) {
                                console.warn(`⚠️ Could not resolve budget for campaign ${campaignId}. Searched structure, files, and metrics.`);
                            }

                            const newBudget = (() => {
                                if (action.params?.new_budget) return parseFloat(String(action.params.new_budget).replace(/[^0-9.]/g, ''));
                                if (currentBudget && changePercent) {
                                    return currentBudget * (1 + (changePercent / 100));
                                }
                                return 0;
                            })();

                            const isBudgetAction = ['ADJUST_BUDGET', 'SCALE_CAMPAIGN', 'INCREASE_BUDGET', 'DECREASE_BUDGET'].includes(action.action_type || action.type || '');

                            // Block execution if we have a budget action but ZERO resolved budget and NO percent change to calculate from
                            // (If we have percent but no budget, backend healing might fix it, but let's be safe: if currentBudget is 0 it's risky)
                            // Actually, backend healing needs change_percent. If we have that, we can let it pass even if currentBudget is 0 here?
                            // No, backend implementation needs target ID to fetch current state.
                            // Let's block only if newBudget is 0 and we can't calculate it.
                            const executionBlocked = isBudgetAction && newBudget === 0 && !changePercent;

                            const finalParams = {
                                ...action.params,
                                current_budget: currentBudget,
                                new_budget: newBudget,
                                change_percent: changePercent,
                                // Ensure strict types for backend
                                budget_type: action.params?.budget_type || 'daily',
                                execution_blocked: executionBlocked,
                                budget_source: budgetSource
                            };

                            const transformed = {
                                id: action.id || `action_${idx}`,
                                type: action.action_type || action.type || 'PAUSE_AD',
                                severity: action.severity || 'opportunity',
                                title: action.title || action.label || `Action: ${action.target?.name || 'Optimization'}`,
                                description: action.description || action.reason || action.reasoning?.primary || 'No description provided',
                                target: {
                                    id: action.target_id || action.target?.id || '',
                                    name: action.label || action.target?.name || 'Ad Set',
                                    type: action.target?.type || 'ad',
                                    campaign_id: campaignId || 'uncategorized',
                                    campaign_name: resolvedCampaignName
                                },
                                params: finalParams,
                                reasoning: {
                                    primary: action.reason || action.reasoning?.primary || 'AI identified optimization opportunity.',
                                    supporting: action.reasoning?.supporting || []
                                },
                                confidence: action.confidence || { score: 0.7, label: 'medium', based_on: 'AI analysis' },
                                impact_prediction: action.predicted_impact ? {
                                    expected_outcome: action.predicted_impact.description || 'Improvement',
                                    time_to_impact_days: '7-14',
                                    risk_level: 'LOW',
                                    daily_savings_estimate: action.predicted_impact.daily_savings,
                                    daily_cost_estimate: action.predicted_impact.daily_cost,
                                    score_improvement_estimate: action.predicted_impact.score_change
                                } : {
                                    expected_outcome: 'Performance Optimization',
                                    time_to_impact_days: '7',
                                    risk_level: 'LOW',
                                    daily_savings_estimate: 0,
                                    score_improvement_estimate: 5
                                },
                                // Keep `predicted_impact` for backward compatibility if needed, but primary is `impact_prediction`
                                predicted_impact: action.predicted_impact || {
                                    score_change: 5,
                                    description: action.reason || 'Potential improvement'
                                },
                                created_at: action.created_at || new Date().toISOString(),
                                metrics_evidence: metricsEvidence,
                                context: {
                                    ...(action.context || {}),
                                    campaign_id: campaignId || 'unknown',
                                    campaign_name: resolvedCampaignName,
                                    budget_level: action.context?.budget_level || 'campaign',
                                    budget_optimization: action.context?.budget_optimization || 'CBO',
                                    ad_account_id: dataset?.id,
                                    // Inject critical params into context too just in case
                                    new_budget: newBudget,
                                    change_percent: changePercent,
                                    execution_blocked: executionBlocked,
                                    budget_source: budgetSource
                                },
                                // DATA RECOVERY: Attempt to reconstruct missing chart data
                                chart_data: (() => {
                                    if (action.chart_data?.values?.length > 0) return action.chart_data;

                                    // Fallback: Construct from metrics evidence trend
                                    if (metricsEvidence?.primary_metric?.trend_data?.length > 0) {
                                        return {
                                            type: 'sparkline',
                                            values: metricsEvidence.primary_metric.trend_data,
                                            labels: metricsEvidence.primary_metric.trend_labels || [],
                                            trend: metricsEvidence.primary_metric.trend || 'neutral',
                                            benchmark_line: metricsEvidence.primary_metric.benchmark_value
                                        };
                                    }

                                    // Fallback 2: Construct from trends if available and matching target
                                    if (analysisResult?.trends && analysisResult.trends.length > 0) {
                                        // Simple fake sparkline from last 7 days of global trends if nothing else
                                        // Ideally we filter by campaign but we might not have granular daily data per campaign here easily
                                        // So we show global trend as "Market Context"
                                        return {
                                            type: 'sparkline',
                                            values: analysisResult.trends.slice(-7).map((t: any) => parseFloat(t.cpa || t.cost_per_action || 0)),
                                            labels: analysisResult.trends.slice(-7).map((t: any) => t.date),
                                            trend: 'neutral',
                                            benchmark_line: 0
                                        };
                                    }

                                    return undefined;
                                })()
                            };
                            return transformed;
                        });

                        console.log('🎯 MetaAnalysisView → ActionCenter: Transformed actions:', transformedActions);

                        // Calculate real currentState from analysis metrics
                        const parseMetricValue = (val: any): number => {
                            if (typeof val === 'number') return val;
                            if (!val) return 0;
                            return parseFloat(String(val).replace(/[^0-9.-]/g, '')) || 0;
                        };

                        const km = analysisResult?.key_metrics;
                        const realCurrentState = km ? {
                            dailySpend: parseMetricValue(km.spend) / 7, // Divide by 7 if Last 7 Days
                            activeAds: dataset?.files?.[0]?.data?.length || 0,
                            avgCPA: parseMetricValue(km.cpa),
                            optimizationScore: typeof analysisResult?.integrated_score === 'number' ? analysisResult.integrated_score : 50
                        } : undefined;

                        console.log('📊 ActionCenter realCurrentState:', realCurrentState);
                        console.log('🔍 ActionCenter adAccountId:', dataset?.id);

                        // Fallback: If dataset.id is missing (e.g. CSV upload), check for account_id in metadata or context
                        const effectiveAdAccountId = dataset?.id ||
                            (analysisResult?._meta as any)?.ad_account_id ||
                            (dataset?.source === 'CSV' ? 'csv-upload-id' : '');

                        if (!effectiveAdAccountId) {
                            console.warn('⚠️ No Ad Account ID found - Action Center execution may fail');
                        }

                        const isIdInvalid = !effectiveAdAccountId || effectiveAdAccountId === 'csv-upload-id';

                        const meta = analysisResult?._meta as any;
                        const isFallback = meta?.isFallbackAnchor;

                        return (
                            <div className="space-y-4">
                                {isFallback && (
                                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
                                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-bold text-blue-900">Dimension-Based Insights</h4>
                                            <p className="text-sm text-blue-800">
                                                Detailed creative analysis was unavailable due to a network timeout.
                                                Insights are being shown based on {meta?.anchorFile || 'other dimensions'}.
                                            </p>
                                        </div>
                                    </div>
                                )}
                                {isIdInvalid && (
                                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
                                        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-bold text-amber-900">Execution Disabled (Demo Mode)</h4>
                                            <p className="text-sm text-amber-800">
                                                We couldn't detect a valid Ad Account ID from this dataset.
                                                You can view recommendations, but applying changes is disabled.
                                            </p>
                                        </div>
                                    </div>
                                )}
                                <ActionCenter
                                    actions={transformedActions}
                                    adAccountId={effectiveAdAccountId}
                                    currentState={realCurrentState}
                                    onActionsApplied={() => {
                                        console.log('✅ Actions applied, refreshing data...');
                                        runAnalysis();
                                    }}
                                    filteredActionIds={strategicFilter?.ids}
                                    strategicActionTitle={strategicFilter?.title}
                                    onClearFilter={handleClearFilter}
                                />
                            </div>
                        );
                    })()
                ) : (
                    <ErrorBoundary>
                        <div className="space-y-4">
                            {(analysisResult?._meta as any)?.isFallbackAnchor && (
                                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
                                        <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-bold text-blue-900">Dimension-Based Insights</h4>
                                            <p className="text-sm text-blue-800">
                                                Detailed creative analysis was unavailable.
                                                Showing insights derived from {(analysisResult?._meta as any)?.anchorFile || 'available data'}.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                            <AuditAnalysisDashboard
                                data={analysisResult}
                                isLoading={isLoading}
                                onNavigateToActionCenter={handleNavigateToActionCenter}
                            />
                        </div>
                    </ErrorBoundary>
                )}
            </div>
        </div>
    );
};