import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AuditConfig, AuditStatus, AuditResult, Finding, ChatMessage, DeepDiveContext, Dataset } from '@/types';
import { PIConfigPanel } from './components/PIConfigPanel';
import { PILoadingState } from './components/PILoadingState';
import { PIResultsDashboard } from './components/PIResultsDashboard';
import { PIDeepDiveChat } from './components/PIDeepDiveChat';
import { PIHistoryView } from './components/PIHistoryView';
import { ArrowLeft, History } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/services/core/firebase';
import { saveAnalysisReport } from '@/services/core/dbService';

interface PerformanceIntelligenceViewProps {
    onBack: () => void;
    userProfile: any;
}

type Phase = 'CONFIG' | 'LOADING' | 'RESULTS' | 'DEEP_DIVE' | 'HISTORY';

export const PerformanceIntelligenceView: React.FC<PerformanceIntelligenceViewProps> = ({ onBack, userProfile }) => {
    const [phase, setPhase] = useState<Phase>('CONFIG');
    const [config, setConfig] = useState<AuditConfig | null>(null);

    const handleBack = () => {
        if (phase === 'RESULTS' || phase === 'HISTORY') {
            setPhase('CONFIG');
            setResult(null);
            setChatHistory([]);
            return;
        }
        if (phase === 'DEEP_DIVE') {
            setPhase('RESULTS');
            setActiveFinding(null);
            return;
        }
        onBack();
    };

    const handleSelectHistoryItem = (item: any) => {
        // item.data should contain the full AuditResult structure
        if (item.data) {
            setResult(item.data);
            setPhase('RESULTS');
        }
    };

    const [status, setStatus] = useState<AuditStatus>({
        stage: 'idle',
        progress: 0,
        currentStep: '',
        estimatedTime: 0
    });
    const [result, setResult] = useState<AuditResult | null>(null);
    const [activeFinding, setActiveFinding] = useState<Finding | null>(null);
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);

    const handleStartAudit = async (auditConfig: AuditConfig) => {
        setConfig(auditConfig);
        setPhase('LOADING');
        setStatus({
            stage: 'loading',
            progress: 0,
            currentStep: 'Initializing audit...',
            estimatedTime: auditConfig.auditType === 'QUICK' ? 600 : 1800
        });

        // Start simulated progress for UX
        const progressInterval = simulateProgress();

        try {
            console.log("Starting audit with config:", auditConfig);

            // 1. Call Backend
            const auditFn = httpsCallable(functions, 'auditSearch');
            const response = await auditFn({
                userId: userProfile.uid,
                datasetIds: auditConfig.datasetIds, // Pass the correct ID array
                dateRange: auditConfig.dateRange,
                auditType: auditConfig.auditType
            });

            const result = response.data as AuditResult;
            console.log("Audit complete:", result);

            // 2. Save Result to Library
            try {
                // Construct a minimal Dataset object for metadata
                const datasetMeta: Dataset = {
                    name: `Audit: ${auditConfig.dateRange.label || 'Custom Range'}`,
                    files: [],
                    source: 'CSV', // Assume CSV for now, or match dataset logic
                    currency: 'EUR'
                };

                await saveAnalysisReport(
                    userProfile.uid,
                    datasetMeta,
                    result
                );
                console.log("Report saved to library");
            } catch (saveError) {
                console.error("Failed to save report to library:", saveError);
                // Don't block showing results if save fails
            }

            clearInterval(progressInterval);
            setResult(result);
            setStatus({ stage: 'complete', progress: 100, currentStep: 'Complete', estimatedTime: 0 });
            setPhase('RESULTS');

        } catch (error: any) {
            console.error('Audit failed:', error);
            clearInterval(progressInterval);

            let errorMessage = 'Analysis failed. Please try again.';
            if (error?.message?.includes('Insufficient credits')) {
                errorMessage = 'Insufficient credits to run this audit.';
            }

            setStatus({ stage: 'error', progress: 0, currentStep: errorMessage, estimatedTime: 0 });
        }
    };

    const simulateProgress = () => {
        let currentProgress = 0;
        const steps = [
            'Checking data quality...',
            'Finding anomalies...',
            'Identifying patterns...',
            'Generating insights...',
            'Finalizing report...'
        ];

        const interval = setInterval(() => {
            currentProgress += Math.random() * 5;
            if (currentProgress > 90) currentProgress = 90; // Cap at 90 until done

            const stepIndex = Math.min(Math.floor((currentProgress / 100) * steps.length), steps.length - 1);

            setStatus(prev => ({
                ...prev,
                progress: Math.floor(currentProgress),
                currentStep: steps[stepIndex],
                estimatedTime: Math.max(5, prev.estimatedTime - 1)
            }));
        }, 1000);

        return interval;
    };



    const handleOpenDeepDive = (finding: Finding) => {
        setActiveFinding(finding);
        setChatHistory([]);
        setPhase('DEEP_DIVE');
    };

    const handleBackFromDeepDive = () => {
        setPhase('RESULTS');
        setActiveFinding(null);
    };

    const handleSendMessage = async (message: string) => {
        if (!activeFinding) return;

        const userMessage: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            content: message,
            timestamp: Date.now()
        };

        setChatHistory(prev => [...prev, userMessage]);

        try {
            const deepDiveFn = httpsCallable(functions, 'auditDeepDive');
            const response = await deepDiveFn({
                userId: userProfile.uid,
                findingId: activeFinding.id,
                question: message,
                context: {
                    finding: activeFinding,
                    conversationHistory: chatHistory.map(m => ({ role: m.role, content: m.content }))
                }
            });

            const data = response.data as any;

            const aiMessage: ChatMessage = {
                id: Date.now().toString(),
                role: 'assistant',
                content: data.answer,
                timestamp: Date.now(),
                creditsUsed: data.creditsUsed
            };

            setChatHistory(prev => [...prev, aiMessage]);

        } catch (error) {
            console.error("Deep dive failed:", error);
            const errorMessage: ChatMessage = {
                id: Date.now().toString(),
                role: 'assistant',
                content: "I'm sorry, I encountered an error analyzing this finding. Please try again.",
                timestamp: Date.now(),
                isError: true
            };
            setChatHistory(prev => [...prev, errorMessage]);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950">
            {/* Header */}
            <div className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-xl sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-6 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={handleBack}
                                className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
                            >
                                <ArrowLeft className="w-5 h-5" />
                                <span className="text-sm font-bold uppercase tracking-wider">
                                    {phase === 'CONFIG' ? 'Back to Dashboard' : 'Back'}
                                </span>
                            </button>
                            <div className="h-6 w-px bg-slate-700" />
                            {phase === 'CONFIG' && (
                                <button
                                    onClick={() => setPhase('HISTORY')}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition-all text-xs font-bold uppercase tracking-wider"
                                >
                                    <History className="w-4 h-4" />
                                    Recent Audits
                                </button>
                            )}
                            {phase !== 'CONFIG' && <div className="h-6 w-px bg-slate-700" />}
                            <div>
                                <h1 className="text-2xl font-black text-white">Performance Intelligence</h1>
                                <p className="text-xs text-slate-400 uppercase tracking-wider">Senior Analyst Console</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="text-right">
                                <div className="text-xs text-slate-400 uppercase tracking-wider">Available Credits</div>
                                <div className="text-lg font-black text-white">
                                    {(userProfile?.creditsLimit || 0) - (userProfile?.creditsUsed || 0)}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-6 py-8">
                {phase === 'CONFIG' && (
                    <AnimatePresence>
                        <PIConfigPanel
                            onStartAudit={handleStartAudit}
                            availableCredits={(userProfile?.creditsLimit || 0) - (userProfile?.creditsUsed || 0)}
                        />
                    </AnimatePresence>
                )}

                {phase === 'HISTORY' && (
                    <PIHistoryView
                        onSelectAnalysis={handleSelectHistoryItem}
                        onBack={() => setPhase('CONFIG')}
                    />
                )}

                {phase === 'LOADING' && (
                    <PILoadingState status={status} />
                )}

                {phase === 'RESULTS' && result && (
                    <PIResultsDashboard
                        result={result}
                        onOpenDeepDive={handleOpenDeepDive}
                    />
                )}

                {phase === 'DEEP_DIVE' && activeFinding && (
                    <PIDeepDiveChat
                        finding={activeFinding}
                        chatHistory={chatHistory}
                        onSendMessage={handleSendMessage}
                        onBack={handleBackFromDeepDive}
                        availableCredits={(userProfile?.creditsLimit || 0) - (userProfile?.creditsUsed || 0)}
                    />
                )}
            </div>
        </div>
    );
};
