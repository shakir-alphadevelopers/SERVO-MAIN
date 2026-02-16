import React, { useState, useEffect } from 'react';
import {
    Database, Search, ShieldAlert, Rocket, TrendingUp, RefreshCw, Facebook
} from 'lucide-react';

const STEPS = [
    {
        id: 0,
        title: "Ingest & Normalize",
        desc: "Securely connect Meta Ads or upload raw CSVs. Our engine instantly cleans, structures, and normalizes your data into a unified 15-dimension format.",
        icon: Database,
        visual: (
            <div className="flex items-center justify-center h-full gap-6 animate-in fade-in zoom-in duration-500 relative">
                <div className="absolute inset-0 bg-indigo-500/5 blur-3xl rounded-full" />
                <div className="w-20 h-20 bg-[#1877F2] rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-900/50 z-10 border border-white/10">
                    <Facebook className="w-10 h-10 text-white" />
                </div>
                <div className="flex gap-2 relative z-10">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping" style={{ animationDelay: '300ms' }} />
                </div>
                <div className="w-20 h-20 bg-emerald-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-emerald-900/50 z-10 border border-white/10">
                    <Database className="w-10 h-10 text-white" />
                </div>
            </div>
        )
    },
    {
        id: 1,
        title: "AI Audit & Detect",
        desc: "Our Gemini 3 models scan for waste. We identify bleeding ad sets, audience fatigue, and creative decay before they drain your budget.",
        icon: Search,
        visual: (
            <div className="relative h-full w-full flex flex-col items-center justify-center animate-in fade-in zoom-in duration-500 px-8">
                <div className="w-full bg-slate-900/80 backdrop-blur-md border border-white/10 rounded-2xl p-4 space-y-3 relative z-10 shadow-2xl">
                    {/* Scanning Line */}
                    <div className="absolute top-0 left-0 w-full h-1 bg-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,1)] animate-[scan_2s_ease-in-out_infinite]" />

                    <div className="flex items-center justify-between">
                        <div className="h-2 w-24 bg-slate-700 rounded-full" />
                        <div className="h-2 w-8 bg-emerald-500/50 rounded-full" />
                    </div>
                    <div className="flex items-center justify-between">
                        <div className="h-2 w-32 bg-slate-700 rounded-full" />
                        <div className="h-2 w-8 bg-emerald-500/50 rounded-full" />
                    </div>
                    <div className="flex items-center justify-between p-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                        <span className="text-[10px] font-mono text-red-400 flex items-center gap-2">
                            <ShieldAlert className="w-3 h-3" /> HIGH CPA DETECTED
                        </span>
                        <span className="text-[10px] font-bold text-red-500">-€450 Waste</span>
                    </div>
                </div>
            </div>
        )
    },
    {
        id: 2,
        title: "Architect & Scale",
        desc: "Turn insights into action. The AI architects a new campaign structure, writes persuasive copy, and generates optimized creatives ready for launch.",
        icon: Rocket,
        visual: (
            <div className="flex flex-col items-center justify-center h-full animate-in fade-in zoom-in duration-500 relative">
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-64 h-64 border border-indigo-500/20 rounded-full animate-[spin_10s_linear_infinite]" />
                    <div className="w-48 h-48 border border-emerald-500/20 rounded-full absolute animate-[spin_15s_linear_infinite_reverse]" />
                </div>

                <div className="relative z-10 text-center space-y-4">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-black text-emerald-400 uppercase tracking-widest">Scale Mode</span>
                    </div>
                    <div className="text-5xl font-black text-white tracking-tighter drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]">
                        +324%
                    </div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">Projected ROAS</div>
                </div>
            </div>
        )
    }
];

export const HowItWorks: React.FC = () => {
    const [activeStep, setActiveStep] = useState(0);

    // Auto-rotate steps in How It Works
    useEffect(() => {
        const interval = setInterval(() => {
            setActiveStep((prev) => (prev + 1) % 3);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <section id="how-it-works" className="py-32 px-6 relative overflow-hidden bg-slate-950">
            <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-indigo-900/10 to-transparent pointer-events-none" />

            <div className="max-w-7xl mx-auto">
                <div className="text-center mb-20 space-y-4">
                    <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white">From Chaos to Clarity</h2>
                    <p className="text-slate-400 max-w-2xl mx-auto text-lg">Stop drowning in spreadsheets. Let the Servo Intelligence Engine do the heavy lifting.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                    {/* Left: The Steps */}
                    <div className="space-y-4">
                        {STEPS.map((step, idx) => (
                            <div
                                key={idx}
                                onClick={() => setActiveStep(idx)}
                                className={`p-8 rounded-[2.5rem] border cursor-pointer transition-all duration-500 group ${activeStep === idx ? 'bg-white/5 border-indigo-500/50 shadow-2xl shadow-indigo-900/20' : 'bg-transparent border-white/5 hover:bg-white/[0.02]'}`}
                            >
                                <div className="flex gap-6">
                                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${activeStep === idx ? 'bg-indigo-600 text-white' : 'bg-white/10 text-slate-500'}`}>
                                        <step.icon className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className={`text-2xl font-black mb-2 transition-colors ${activeStep === idx ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`}>{step.title}</h3>
                                        <p className={`text-sm leading-relaxed font-medium transition-colors ${activeStep === idx ? 'text-slate-300' : 'text-slate-600'}`}>{step.desc}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Right: The Dynamic Visualizer */}
                    <div className="relative h-[600px] bg-[#020617] rounded-[3rem] border border-white/10 shadow-2xl p-4 overflow-hidden">
                        {/* Screen Bezel */}
                        <div className="absolute inset-0 border-[12px] border-slate-900 rounded-[3rem] pointer-events-none z-20" />

                        {/* Dynamic Content */}
                        <div className="absolute inset-0 flex items-center justify-center bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20" />

                        <div className="relative z-10 w-full h-full p-8 flex flex-col">
                            <div className="flex justify-between items-center mb-8 opacity-50">
                                <div className="flex gap-2">
                                    <div className="w-3 h-3 rounded-full bg-red-500" />
                                    <div className="w-3 h-3 rounded-full bg-yellow-500" />
                                    <div className="w-3 h-3 rounded-full bg-green-500" />
                                </div>
                                <div className="text-[10px] font-mono text-indigo-400">System Active</div>
                            </div>

                            {/* The changing screen content */}
                            <div className="flex-1 rounded-2xl border border-white/5 bg-white/[0.02] backdrop-blur-sm relative overflow-hidden">
                                {STEPS[activeStep].visual}
                            </div>

                            {/* Processing Status Bar */}
                            <div className="mt-8 bg-slate-900 rounded-xl p-4 border border-white/10 flex items-center gap-4">
                                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center animate-spin-slow">
                                    <RefreshCw className="w-4 h-4 text-white" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Processing Node</div>
                                    <div className="text-xs text-white font-mono">{activeStep === 0 ? 'Ingesting Data...' : activeStep === 1 ? 'Running 15-Dim Audit...' : 'Generating Growth Plan...'}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};
