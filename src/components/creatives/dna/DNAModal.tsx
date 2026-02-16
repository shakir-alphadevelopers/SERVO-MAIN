import React, { useEffect } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { useCreativeDNA } from '@/hooks/useCreativeDNA';
import { Button } from '@/components/shared/ui/UIComponents';
import { X, Loader2, AlertCircle, Dna } from 'lucide-react';
import { VisualAnalysisCard } from './VisualAnalysisCard';
import { PerformanceMetricsCard } from './PerformanceMetricsCard';
import { ContentTagsCard } from './ContentTagsCard';
import { AIParametersCard } from './AIParametersCard';
import "@/styles/liquid-glass.css"; // Ensure styles are imported

interface DNAModalProps {
    creativeId: string;
    onClose: () => void;
    isOpen: boolean; // Added isOpen prop
}

export function DNAModal({ creativeId, onClose, isOpen }: DNAModalProps) {
    const { dna, isLoading, error, refreshDNA, loadDNA } = useCreativeDNA(isOpen ? creativeId : null);

    // The useEffect for initial load is now handled by passing creativeId to the hook directly
    // and the hook's internal logic. If a manual refresh is needed, refreshDNA can be called.

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [onClose]);

    const hasAIParams = dna?.source === 'ai_generated' && dna.ai_params;

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div
                className="liquid-glass-premium w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col rounded-[2.5rem] shadow-2xl border border-white/20 relative animate-in zoom-in-95 duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between p-8 border-b border-slate-100 bg-white/50 backdrop-blur-xl shrink-0">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 flex items-center gap-3">
                            <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600">
                                <Dna className="w-6 h-6" />
                            </div>
                            Creative DNA
                        </h2>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2">
                            ID: <span className="font-mono text-slate-500">{creativeId}</span>
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-3 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto bg-white/30 custom-scrollbar">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-32">
                            <Loader2 className="w-12 h-12 animate-spin text-indigo-600 mb-4" />
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Sequencing DNA...</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center py-32 text-center px-6">
                            <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mb-6">
                                <AlertCircle className="w-10 h-10 text-rose-500" />
                            </div>
                            <h3 className="text-xl font-black text-slate-900 mb-2">Analysis Failed</h3>
                            <p className="text-slate-500 font-medium max-w-sm mb-6">
                                {error}
                            </p>
                            <p className="text-xs text-slate-400 mb-4 font-mono select-all">
                                ID: {creativeId}
                            </p>
                            <Button onClick={() => loadDNA(creativeId)} variant="secondary">
                                Try Again
                            </Button>
                        </div>
                    ) : !dna ? (
                        <div className="flex flex-col items-center justify-center py-32 text-center px-6">
                            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                                <AlertCircle className="w-10 h-10 text-slate-300" />
                            </div>
                            <h3 className="text-xl font-black text-slate-900 mb-2">No DNA Available</h3>
                            <p className="text-slate-500 font-medium max-w-sm mb-4">
                                Creative DNA is only available for creatives analyzed after the implementation of this feature.
                            </p>
                            <p className="text-xs text-slate-400 mb-6 font-mono select-all">
                                Checked ID: {creativeId}
                            </p>
                            <Button onClick={() => loadDNA(creativeId)} variant="secondary" size="sm">
                                Check Again
                            </Button>
                        </div>
                    ) : (
                        <>
                            {/* Desktop: Tabs */}
                            <div className="hidden md:block h-full">
                                <Tabs.Root defaultValue="visual" className="flex flex-col h-full">
                                    <Tabs.List className="flex px-8 border-b border-slate-100 bg-white/40 shrink-0 sticky top-0 z-10 backdrop-blur-md">
                                        <Tabs.Trigger
                                            value="visual"
                                            className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 data-[state=active]:text-indigo-600 data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 transition-all outline-none"
                                        >
                                            Visual Analysis
                                        </Tabs.Trigger>
                                        <Tabs.Trigger
                                            value="performance"
                                            className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 data-[state=active]:text-indigo-600 data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 transition-all outline-none"
                                        >
                                            Performance
                                        </Tabs.Trigger>
                                        <Tabs.Trigger
                                            value="tags"
                                            className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 data-[state=active]:text-indigo-600 data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 transition-all outline-none"
                                        >
                                            Content Tags
                                        </Tabs.Trigger>
                                        {hasAIParams && (
                                            <Tabs.Trigger
                                                value="ai"
                                                className="px-6 py-4 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 data-[state=active]:text-indigo-600 data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 transition-all outline-none"
                                            >
                                                AI Params
                                            </Tabs.Trigger>
                                        )}
                                    </Tabs.List>

                                    <div className="p-8 pb-20">
                                        <Tabs.Content value="visual" className="outline-none animate-in slide-in-from-right-4 fade-in duration-300">
                                            <VisualAnalysisCard dna={dna} />
                                        </Tabs.Content>
                                        <Tabs.Content value="performance" className="outline-none animate-in slide-in-from-right-4 fade-in duration-300">
                                            <PerformanceMetricsCard dna={dna} onRefresh={refreshDNA} />
                                        </Tabs.Content>
                                        <Tabs.Content value="tags" className="outline-none animate-in slide-in-from-right-4 fade-in duration-300">
                                            <ContentTagsCard dna={dna} />
                                        </Tabs.Content>
                                        {hasAIParams && (
                                            <Tabs.Content value="ai" className="outline-none animate-in slide-in-from-right-4 fade-in duration-300">
                                                <AIParametersCard dna={dna} />
                                            </Tabs.Content>
                                        )}
                                    </div>
                                </Tabs.Root>
                            </div>

                            {/* Mobile: Stacked */}
                            <div className="md:hidden p-6 space-y-8 pb-20">
                                <section>
                                    <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">Visual</h3>
                                    <VisualAnalysisCard dna={dna} />
                                </section>
                                <section>
                                    <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">Performance</h3>
                                    <PerformanceMetricsCard dna={dna} onRefresh={refreshDNA} />
                                </section>
                                <section>
                                    <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">Content</h3>
                                    <ContentTagsCard dna={dna} />
                                </section>
                                {hasAIParams && (
                                    <section>
                                        <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest mb-4 border-b border-slate-100 pb-2">AI Details</h3>
                                        <AIParametersCard dna={dna} />
                                    </section>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
