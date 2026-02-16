import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, Sparkles, User, Loader2, Search, X } from 'lucide-react';
import { AdPilotAnalysis } from '@/types';

interface AuditAIConsoleProps {
    analysisData: AdPilotAnalysis;
}

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

export const AuditAIConsole: React.FC<AuditAIConsoleProps> = ({ analysisData }) => {
    const [query, setQuery] = useState('');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isDeepResearch, setIsDeepResearch] = useState(false);

    const scrollRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const [isVisible, setIsVisible] = useState(true);
    const lastScrollY = useRef(0);

    // Smart Scroll Logic
    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            // Show if scrolling up, or if near top, or if near bottom (optional: keep hidden at bottom to see content? User said disappear scrolling down)
            // Let's stick to: Hide on scroll down, Show on scroll up.
            // Also keep visible if very close to top to avoid flickering on initial load
            if (currentScrollY < lastScrollY.current || currentScrollY < 50) {
                setIsVisible(true);
            } else if (currentScrollY > lastScrollY.current && currentScrollY > 50) {
                setIsVisible(false);
            }

            lastScrollY.current = currentScrollY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Auto-scroll to bottom of chat
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isLoading]);

    const handleSearch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!query.trim() || isLoading) return;

        const userMsg: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: query,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMsg]);
        setQuery('');
        setIsLoading(true);

        try {
            // Prepare context for the AI
            const context = {
                overallScore: analysisData.integrated_score,
                executiveVerdict: analysisData.executive_verdict.summary,
                keyMetrics: analysisData.key_metrics,
                deepInsights: analysisData.strategic_grid.map(i => ({
                    title: i.title,
                    confidence: i.confidence,
                    insightType: i.category === 'Performance Drivers' ? 'DRIVER' :
                        i.category === 'Watch-outs' ? 'RISK' : 'OPPORTUNITY',
                    projectedImpact: i.impact
                })),
                campaignType: 'Audit Analysis', // Generic for now
                language: 'en' // Default to English, can be dynamic
            };

            // Use environment variable or default to the cloud function URL
            const FUNCTIONS_BASE = (import.meta as any).env?.VITE_FUNCTIONS_BASE_URL ||
                "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

            const response = await fetch(`${FUNCTIONS_BASE}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: [...messages, userMsg].map(m => ({ role: m.role, content: m.content })),
                    analysisContext: context
                })
            });

            if (!response.ok) throw new Error('Failed to fetch response');

            const data = await response.json();

            const aiMsg: Message = {
                id: Date.now().toString() + '_ai',
                role: 'assistant',
                content: data.content || "I couldn't generate a response. Please try again.",
                timestamp: new Date()
            };

            setMessages(prev => [...prev, aiMsg]);
        } catch (error) {
            console.error("Chat error:", error);
            const errorMsg: Message = {
                id: Date.now().toString() + '_err',
                role: 'assistant',
                content: "I encountered an error connecting to the analysis provided. Please try again.",
                timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
            // Keep focus on input for rapid fire
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    return (
        <div className="w-full max-w-4xl mx-auto mt-8 mb-12 relative z-10">
            <div className="relative overflow-hidden rounded-[2.5rem] bg-[#050B14] border border-indigo-500/20 shadow-2xl backdrop-blur-xl">

                {/* Ambient Background Glow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-64 bg-indigo-600/10 blur-[100px] rounded-full pointer-events-none" />

                <div className="relative p-8 md:p-12">

                    {/* Header */}
                    <div className="flex flex-col items-center justify-center mb-10 text-center">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-950/50 border border-indigo-500/30 mb-6">
                            <Bot className="w-4 h-4 text-indigo-400" />
                            <span className="text-[10px] font-bold tracking-[0.2em] text-indigo-300 uppercase">Senior Analyst Console</span>
                        </div>

                        <h2 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-4">
                            Audit Search
                        </h2>

                        {/* Deep Research Toggle (Visual Only) */}
                        <div
                            className="flex items-center gap-3 cursor-pointer group"
                            onClick={() => setIsDeepResearch(!isDeepResearch)}
                        >
                            <div className={`w-10 h-6 rounded-full p-1 transition-colors duration-300 ${isDeepResearch ? 'bg-indigo-600' : 'bg-slate-800'}`}>
                                <div className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-300 ${isDeepResearch ? 'translate-x-4' : 'translate-x-0'}`} />
                            </div>
                            <span className={`text-xs font-bold tracking-widest uppercase transition-colors ${isDeepResearch ? 'text-indigo-400' : 'text-slate-500'}`}>
                                Deep Research
                            </span>
                        </div>
                    </div>

                    {/* Chat History Area - Only shows when there are messages */}
                    {messages.length > 0 && (
                        <div
                            ref={scrollRef}
                            className="mb-8 max-h-[400px] overflow-y-auto space-y-6 scrollbar-thin scrollbar-thumb-indigo-900 scrollbar-track-transparent pr-4"
                        >
                            {messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                >
                                    {msg.role === 'assistant' && (
                                        <div className="w-8 h-8 rounded-full bg-indigo-600/20 flex items-center justify-center flex-shrink-0 border border-indigo-500/30">
                                            <Sparkles className="w-4 h-4 text-indigo-400" />
                                        </div>
                                    )}

                                    <div className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${msg.role === 'user'
                                        ? 'bg-indigo-600 text-white rounded-tr-sm'
                                        : 'bg-slate-900/50 text-slate-300 border border-indigo-500/10 rounded-tl-sm'
                                        }`}>
                                        {msg.content}
                                    </div>

                                    {msg.role === 'user' && (
                                        <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center flex-shrink-0">
                                            <User className="w-4 h-4 text-slate-400" />
                                        </div>
                                    )}
                                </div>
                            ))}

                            {isLoading && (
                                <div className="flex gap-4">
                                    <div className="w-8 h-8 rounded-full bg-indigo-600/20 flex items-center justify-center flex-shrink-0 border border-indigo-500/30">
                                        <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
                                    </div>
                                    <div className="p-4 rounded-2xl bg-slate-900/50 border border-indigo-500/10 rounded-tl-sm text-slate-400 text-xs font-medium animate-pulse">
                                        Analyzing audit vectors...
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Input Area */}
                    <div className="relative max-w-2xl mx-auto group">
                        <div className="absolute inset-0 bg-indigo-500/20 rounded-2xl blur-xl group-hover:bg-indigo-500/30 transition-all duration-500 opacity-0 group-hover:opacity-100" />

                        <form onSubmit={handleSearch} className="relative flex items-center">
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Ask a cross-dimensional question..."
                                className="w-full bg-[#0A101F] text-white placeholder-slate-500 text-lg px-6 py-5 rounded-2xl border border-indigo-500/20 focus:border-indigo-500/50 focus:ring-0 focus:outline-none transition-all shadow-inner"
                                disabled={isLoading}
                            />

                            <div className="absolute right-3 flex items-center gap-3">
                                <button
                                    type="submit"
                                    disabled={!query.trim() || isLoading}
                                    className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-xl transition-all duration-200 shadow-lg shadow-indigo-900/20"
                                >
                                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                                </button>

                                {/* Voice Input Placeholder - visual only for now as per design */}
                                <button
                                    type="button"
                                    className="p-3 bg-[#111827] hover:bg-slate-800 text-indigo-400 rounded-xl border border-indigo-900/30 transition-colors"
                                >
                                    <div className="w-5 h-5 flex items-center justify-center">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                                            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                            <line x1="12" y1="19" x2="12" y2="23" />
                                            <line x1="8" y1="23" x2="16" y2="23" />
                                        </svg>
                                    </div>
                                </button>
                            </div>
                        </form>
                    </div>

                </div>
            </div>
        </div>
    );
};
