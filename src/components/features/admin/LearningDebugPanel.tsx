// src/components/features/admin/LearningDebugPanel.tsx
import React, { useState } from 'react';
import { getAuth } from 'firebase/auth';
import {
    Bug,
    CheckCircle,
    XCircle,
    AlertTriangle,
    Info,
    Loader2,
    RefreshCw,
    Database,
    Brain,
    Zap,
    Trash2
} from 'lucide-react';

interface DiagnosticsResult {
    requestId: string;
    timestamp: string;
    userId: string;
    workspaceId: string | null;
    config: {
        apiKeyPresent: boolean;
        thresholds: Record<string, number>;
    };
    collections: {
        userMemories: {
            total: number;
            byActionType: Record<string, number>;
            bySource: Record<string, number>;
            recentSamples: Array<{
                id: string;
                actionType: string;
                type: string;
                source: string;
                score: number;
                summary: string;
                createdAt: string;
            }>;
            error?: string;
        };
        workspacePatterns: {
            total: number;
            samples?: any[];
            error?: string;
            skipped?: boolean;
        };
        globalPatterns: {
            total: number;
            samples?: any[];
            error?: string;
        };
        experiments: {
            total: number;
            byStatus: Record<string, number>;
            error?: string;
        };
    };
    tests: {
        embedding: { status: string; dimensions?: number; latencyMs?: number; error?: string };
        memoryRetrieval: { status: string; memoriesFound?: number; latencyMs?: number; error?: string };
        contextBuilding: { status: string; contextLength?: number; memoriesUsed?: number; preview?: string; error?: string };
        mockLearning: { status: string; learnedPatterns?: number; latencyMs?: number; error?: string };
    };
    recommendations: Array<{
        severity: 'critical' | 'warning' | 'info';
        issue: string;
        suggestion: string;
    }>;
    summary: {
        healthScore: number;
        totalLatencyMs: number;
        testsRun: number;
        testsPassed: number;
        recommendationsCount: number;
    };
}

const API_BASE = import.meta.env.VITE_FUNCTIONS_BASE_URL ||
    'https://us-central1-gen-lang-client-0164773555.cloudfunctions.net';

export const LearningDebugPanel: React.FC<{ workspaceId?: string }> = ({ workspaceId }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [isRunningMock, setIsRunningMock] = useState(false);
    const [diagnostics, setDiagnostics] = useState<DiagnosticsResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const runDiagnostics = async (runMockLearning = false) => {
        if (runMockLearning) {
            setIsRunningMock(true);
        } else {
            setIsLoading(true);
        }
        setError(null);

        try {
            const auth = getAuth();
            const token = await auth.currentUser?.getIdToken();

            if (!token) {
                throw new Error('Not authenticated');
            }

            const response = await fetch(`${API_BASE}/debugLearningSystem`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    workspaceId,
                    runMockLearning
                })
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP ${response.status}`);
            }

            const result = await response.json();
            setDiagnostics(result);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
            setIsRunningMock(false);
        }
    };

    const cleanupDebugMemories = async () => {
        try {
            const auth = getAuth();
            const token = await auth.currentUser?.getIdToken();

            const response = await fetch(`${API_BASE}/cleanupDebugMemories`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                }
            });

            const result = await response.json();
            alert(`Cleaned up ${result.deleted} debug memories`);
            runDiagnostics();
        } catch (err: any) {
            alert(`Cleanup failed: ${err.message}`);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'success': return <CheckCircle className="w-4 h-4 text-emerald-500" />;
            case 'failed':
            case 'error': return <XCircle className="w-4 h-4 text-rose-500" />;
            case 'skipped': return <Info className="w-4 h-4 text-slate-400" />;
            default: return <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />;
        }
    };

    const getSeverityIcon = (severity: string) => {
        switch (severity) {
            case 'critical': return <XCircle className="w-4 h-4 text-rose-500" />;
            case 'warning': return <AlertTriangle className="w-4 h-4 text-amber-500" />;
            default: return <Info className="w-4 h-4 text-blue-500" />;
        }
    };

    const getHealthColor = (score: number) => {
        if (score >= 80) return 'text-emerald-600 bg-emerald-50';
        if (score >= 60) return 'text-amber-600 bg-amber-50';
        return 'text-rose-600 bg-rose-50';
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header */}
            <div className="bg-slate-900 text-white p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Bug className="w-6 h-6" />
                        <div>
                            <h2 className="text-lg font-bold">AI Learning System Diagnostics</h2>
                            <p className="text-slate-400 text-sm">Debug & monitor the self-learning architecture</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => runDiagnostics(false)}
                            disabled={isLoading}
                            className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
                        >
                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                            Run Diagnostics
                        </button>
                    </div>
                </div>
            </div>

            {/* Error State */}
            {error && (
                <div className="p-4 bg-rose-50 border-b border-rose-100">
                    <div className="flex items-center gap-2 text-rose-700">
                        <XCircle className="w-5 h-5" />
                        <span className="font-medium">{error}</span>
                    </div>
                </div>
            )}

            {/* Results */}
            {diagnostics && (
                <div className="p-6 space-y-6">
                    {/* Summary Card */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <div className={`p-4 rounded-xl ${getHealthColor(diagnostics.summary.healthScore)}`}>
                            <div className="text-3xl font-black">{diagnostics.summary.healthScore}</div>
                            <div className="text-xs font-bold uppercase tracking-wider opacity-70">Health Score</div>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50">
                            <div className="text-3xl font-black text-slate-900">
                                {diagnostics.collections.userMemories.total}
                            </div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Memories</div>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50">
                            <div className="text-3xl font-black text-slate-900">
                                {diagnostics.summary.testsPassed}/{diagnostics.summary.testsRun}
                            </div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Tests Passed</div>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50">
                            <div className="text-3xl font-black text-slate-900">
                                {diagnostics.summary.totalLatencyMs}ms
                            </div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Latency</div>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50">
                            <div className="text-3xl font-black text-slate-900">
                                {diagnostics.collections.userMemories.bySource?.automatic || 0}
                            </div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Auto-Learned</div>
                        </div>
                    </div>

                    {/* Recommendations */}
                    {diagnostics.recommendations.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="font-bold text-slate-900 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" /> Recommendations
                            </h3>
                            {diagnostics.recommendations.map((rec, idx) => (
                                <div
                                    key={idx}
                                    className={`p-4 rounded-xl border ${rec.severity === 'critical' ? 'bg-rose-50 border-rose-200' :
                                        rec.severity === 'warning' ? 'bg-amber-50 border-amber-200' :
                                            'bg-blue-50 border-blue-200'
                                        }`}
                                >
                                    <div className="flex items-start gap-3">
                                        {getSeverityIcon(rec.severity)}
                                        <div>
                                            <div className="font-bold text-slate-900">{rec.issue}</div>
                                            <div className="text-sm text-slate-600 mt-1">{rec.suggestion}</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Tests */}
                    <div className="space-y-2">
                        <h3 className="font-bold text-slate-900 flex items-center gap-2">
                            <Zap className="w-4 h-4" /> Functional Tests
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {Object.entries(diagnostics.tests).map(([name, test]) => {
                                const t = test as any; // Cast to any to access all potential properties safely
                                return (
                                    <div key={name} className="p-4 bg-slate-50 rounded-xl flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            {getStatusIcon(t.status)}
                                            <div>
                                                <div className="font-bold text-slate-900 capitalize">
                                                    {name.replace(/([A-Z])/g, ' $1').trim()}
                                                </div>
                                                {t.latencyMs && (
                                                    <div className="text-xs text-slate-500">{t.latencyMs}ms</div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            {t.dimensions && <span className="text-xs text-slate-500">{t.dimensions} dims</span>}
                                            {t.memoriesFound !== undefined && (
                                                <span className="text-xs text-slate-500">{t.memoriesFound} found</span>
                                            )}
                                            {t.memoriesUsed !== undefined && (
                                                <span className="text-xs text-slate-500">{t.memoriesUsed} used</span>
                                            )}
                                            {t.learnedPatterns !== undefined && (
                                                <span className="text-xs text-emerald-600 font-bold">
                                                    +{t.learnedPatterns} patterns
                                                </span>
                                            )}
                                            {t.error && (
                                                <span className="text-xs text-rose-500">{t.error}</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Memory Breakdown */}
                    <div className="space-y-2">
                        <h3 className="font-bold text-slate-900 flex items-center gap-2">
                            <Brain className="w-4 h-4" /> Memory Breakdown
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {Object.entries(diagnostics.collections.userMemories.byActionType || {}).map(([type, count]) => (
                                <div key={type} className="p-3 bg-indigo-50 rounded-xl">
                                    <div className="text-xl font-black text-indigo-900">{count}</div>
                                    <div className="text-xs font-bold text-indigo-600 uppercase">{type}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Recent Memories */}
                    {diagnostics.collections.userMemories.recentSamples?.length > 0 && (
                        <div className="space-y-2">
                            <h3 className="font-bold text-slate-900 flex items-center gap-2">
                                <Database className="w-4 h-4" /> Recent Memories
                            </h3>
                            <div className="space-y-2">
                                {diagnostics.collections.userMemories.recentSamples.map((memory) => (
                                    <div key={memory.id} className="p-3 bg-slate-50 rounded-xl">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-xs font-bold text-slate-500 uppercase">
                                                {memory.actionType} • {memory.source}
                                            </span>
                                            <span className="text-xs text-slate-400">
                                                {memory.createdAt ? new Date(memory.createdAt).toLocaleDateString() : 'N/A'}
                                            </span>
                                        </div>
                                        <div className="text-sm text-slate-700">{memory.summary}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t border-slate-200">
                        <button
                            onClick={() => runDiagnostics(true)}
                            disabled={isRunningMock}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-50"
                        >
                            {isRunningMock ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                            Test Mock Learning
                        </button>
                        <button
                            onClick={cleanupDebugMemories}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors"
                        >
                            <Trash2 className="w-4 h-4" />
                            Cleanup Debug Entries
                        </button>
                    </div>

                    {/* Context Preview */}
                    {diagnostics.tests.contextBuilding?.preview && (
                        <div className="space-y-2">
                            <h3 className="font-bold text-slate-900">Context Preview</h3>
                            <pre className="p-4 bg-slate-900 text-slate-100 rounded-xl text-xs overflow-x-auto">
                                {diagnostics.tests.contextBuilding.preview}
                            </pre>
                        </div>
                    )}

                    {/* Raw JSON */}
                    <details className="group">
                        <summary className="cursor-pointer text-sm font-bold text-slate-500 hover:text-slate-700">
                            View Raw JSON
                        </summary>
                        <pre className="mt-2 p-4 bg-slate-900 text-slate-100 rounded-xl text-xs overflow-x-auto max-h-96">
                            {JSON.stringify(diagnostics, null, 2)}
                        </pre>
                    </details>
                </div>
            )}

            {/* Empty State */}
            {!diagnostics && !error && !isLoading && (
                <div className="p-12 text-center">
                    <Bug className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-slate-900 mb-2">Ready to Diagnose</h3>
                    <p className="text-slate-500 mb-6">
                        Click "Run Diagnostics" to check the health of your AI learning system.
                    </p>
                    <button
                        onClick={() => runDiagnostics(false)}
                        className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors"
                    >
                        Run Diagnostics
                    </button>
                </div>
            )}
        </div>
    );
};

export default LearningDebugPanel;
