import React from 'react';
import {
    Facebook, Rocket, Brain, FileSpreadsheet, Target
} from 'lucide-react';

const GoogleAdsLogo = () => (
    <svg viewBox="0 0 48 48" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M43.611 20.083H42V20H24V28H35.303C33.604 32.794 29.034 36 24 36C17.373 36 12 30.627 12 24C12 17.373 17.373 12 24 12C27.059 12 29.842 13.154 31.961 15.039L37.618 9.382C34.046 6.053 29.268 4 24 4C12.955 4 4 12.955 4 24C4 35.045 12.955 44 24 44C35.045 44 44 35.045 44 24C44 22.659 43.862 21.35 43.611 20.083Z" fill="#FFC107" />
        <path d="M6.30603 14.691L12.877 19.51C14.655 15.108 18.961 12 24 12C27.059 12 29.842 13.154 31.961 15.039L37.618 9.382C34.046 6.053 29.268 4 24 4C16.318 4 9.65603 8.337 6.30603 14.691Z" fill="#FF3D00" />
        <path d="M24 44C29.166 44 33.86 42.023 37.409 38.808L31.225 33.529C29.233 35.133 26.733 36 24 36C18.875 36 14.241 32.68 12.593 27.74L6.021 32.635C9.432 39.356 16.29 44 24 44Z" fill="#4CAF50" />
        <path d="M43.611 20.083H42V20H24V28H35.303C34.526 30.193 33.084 32.083 31.225 33.529L37.409 38.808C41.457 35.078 44 29.855 44 24C44 22.659 43.862 21.35 43.611 20.083Z" fill="#1976D2" />
    </svg>
);

const TikTokLogo = () => (
    <svg viewBox="0 0 24 24" fill="none" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743l-.002-.001.002.001a2.895 2.895 0 0 1 3.183-4.51v-3.5a6.329 6.329 0 0 0-5.394 10.692 6.33 6.33 0 0 0 10.857-4.424V8.687a8.182 8.182 0 0 0 4.773 1.526V6.79a4.831 4.831 0 0 1-1.003-.104z" fill="white" />
    </svg>
);

const LinkedInLogo = () => (
    <svg viewBox="0 0 48 48" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M42 4H6C4.89543 4 4 4.89543 4 6V42C4 43.1046 4.89543 44 6 44H42C43.1046 44 44 43.1046 44 42V6C44 4.89543 43.1046 4 42 4Z" fill="#0077B5" />
        <path d="M12 19H17V36H12V19ZM14.5 12C16.16 12 17.5 13.34 17.5 15C17.5 16.66 16.16 18 14.5 18C12.84 18 11.5 16.66 11.5 15C11.5 13.34 12.84 12 14.5 12ZM20 19H25V21.5C25 21.5 26.63 18.5 30.5 18.5C34.37 18.5 36 21.5 36 26.5V36H31V27.5C31 25.5 30.5 23 28 23C25.5 23 25 25.5 25 27.5V36H20V19Z" fill="white" />
    </svg>
);

export const FeaturesGrid: React.FC = () => {
    return (
        <section id="features" className="py-32 px-6 relative">
            <div className="max-w-7xl mx-auto">
                <div className="text-center mb-20 space-y-4">
                    <h2 className="text-4xl md:text-6xl font-black tracking-tight text-white">Full-Stack Ad Intelligence</h2>
                    <p className="text-slate-400 max-w-2xl mx-auto text-lg">Everything you need to analyze, strategize, and optimize in one unified operating system.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-6 gap-6 h-auto md:h-[750px]">
                    {/* Card 1: Meta Integration + Roadmap (Large) */}
                    <div className="md:col-span-4 bg-[#0B1021] border border-white/10 rounded-[2.5rem] p-10 relative overflow-hidden group hover:border-indigo-500/50 transition-all duration-500">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 h-full">
                            {/* Left Side: Meta */}
                            <div className="flex flex-col justify-start pt-10 md:pt-12 h-full pl-4 relative z-20">
                                <div>
                                    <div className="w-16 h-16 bg-[#1877F2] rounded-2xl flex items-center justify-center mb-8 shadow-lg shadow-blue-900/50">
                                        <Facebook className="w-8 h-8 text-white" />
                                    </div>
                                    <h3 className="text-3xl font-black mb-4 text-white">Direct Meta Sync</h3>
                                    <p className="text-slate-400 font-medium text-lg leading-relaxed">
                                        Connect your ad account securely. We pull 15+ dimensions of data instantly including age, gender, and placements.
                                    </p>
                                </div>
                                <div className="flex gap-3 mt-10">
                                    <div className="px-4 py-2 bg-white/5 rounded-xl text-xs font-bold text-slate-300 border border-white/5">Real-time Data</div>
                                    <div className="px-4 py-2 bg-white/5 rounded-xl text-xs font-bold text-slate-300 border border-white/5">No CSV Needed</div>
                                </div>
                            </div>

                            {/* Right Side: Roadmap Sidebar (Floating Card) */}
                            <div className="flex flex-col justify-center items-center h-full">
                                <div className="w-full bg-[#020617] border border-white/10 rounded-3xl p-6 shadow-2xl relative z-10">
                                    <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                                        <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                                            <Rocket className="w-3 h-3" /> Native Integrations Roadmap
                                        </span>
                                    </div>

                                    <div className="space-y-3">
                                        {/* Google Ads */}
                                        <div className="group flex items-center justify-between p-4 rounded-2xl hover:bg-white/5 transition-all cursor-default border border-transparent hover:border-white/5">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-white/5 p-2 flex items-center justify-center group-hover:bg-white/10 transition-colors shadow-sm opacity-40 grayscale group-hover:opacity-100 group-hover:grayscale-0 duration-300">
                                                    <GoogleAdsLogo />
                                                </div>
                                                <span className="text-sm font-bold text-slate-500 group-hover:text-white transition-colors">Google Ads</span>
                                            </div>
                                            <span className="text-[9px] font-black text-slate-600 bg-slate-800/50 px-3 py-1.5 rounded-lg uppercase tracking-widest group-hover:text-slate-500 transition-colors border border-white/5">Soon</span>
                                        </div>

                                        {/* TikTok Ads */}
                                        <div className="group flex items-center justify-between p-4 rounded-2xl hover:bg-white/5 transition-all cursor-default border border-transparent hover:border-white/5">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-white/5 p-2 flex items-center justify-center group-hover:bg-white/10 transition-colors shadow-sm opacity-40 grayscale group-hover:opacity-100 group-hover:grayscale-0 duration-300 text-white">
                                                    <TikTokLogo />
                                                </div>
                                                <span className="text-sm font-bold text-slate-500 group-hover:text-white transition-colors">TikTok Ads</span>
                                            </div>
                                            <span className="text-[9px] font-black text-slate-600 bg-slate-800/50 px-3 py-1.5 rounded-lg uppercase tracking-widest group-hover:text-slate-500 transition-colors border border-white/5">Soon</span>
                                        </div>

                                        {/* LinkedIn Ads */}
                                        <div className="group flex items-center justify-between p-4 rounded-2xl hover:bg-white/5 transition-all cursor-default border border-transparent hover:border-white/5">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-white/5 p-2 flex items-center justify-center group-hover:bg-white/10 transition-colors shadow-sm opacity-40 grayscale group-hover:opacity-100 group-hover:grayscale-0 duration-300">
                                                    <LinkedInLogo />
                                                </div>
                                                <span className="text-sm font-bold text-slate-500 group-hover:text-white transition-colors">LinkedIn Ads</span>
                                            </div>
                                            <span className="text-[9px] font-black text-slate-600 bg-slate-800/50 px-3 py-1.5 rounded-lg uppercase tracking-widest group-hover:text-slate-500 transition-colors border border-white/5">Soon</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Strategy (Tall) */}
                    <div className="md:col-span-2 md:row-span-2 bg-[#0B1021] border border-white/10 rounded-[2.5rem] p-10 relative overflow-hidden group hover:border-violet-500/50 transition-all duration-500">
                        <div className="absolute inset-0 bg-gradient-to-b from-violet-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="relative z-10 h-full flex flex-col">
                            <div className="w-16 h-16 bg-gradient-to-br from-violet-600 to-fuchsia-600 rounded-2xl flex items-center justify-center mb-8 shadow-xl shadow-violet-900/20">
                                <Brain className="w-8 h-8 text-white" />
                            </div>
                            <h3 className="text-3xl font-black mb-4 text-white">Strategy Architect</h3>
                            <p className="text-slate-400 font-medium mb-8 leading-relaxed">Don't know where to start? Describe your product, and our AI will build a full-funnel media plan, budget allocation, and audience targeting strategy.</p>

                            {/* Visual Element */}
                            <div className="mt-auto bg-black/40 rounded-2xl p-5 border border-white/10 space-y-3 backdrop-blur-md">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase">Funnel Allocation</span>
                                    <span className="text-[10px] font-bold text-violet-400">OPTIMIZED</span>
                                </div>
                                <div className="flex gap-1 h-2 rounded-full overflow-hidden">
                                    <div className="w-[60%] bg-violet-500" />
                                    <div className="w-[25%] bg-fuchsia-500" />
                                    <div className="w-[15%] bg-indigo-500" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Card 3: CSV (Medium) */}
                    <div className="md:col-span-2 bg-[#0B1021] border border-white/10 rounded-[2.5rem] p-10 relative overflow-hidden group hover:border-emerald-500/50 transition-all duration-500">
                        <div className="relative z-10">
                            <div className="w-14 h-14 bg-gradient-to-br from-emerald-600 to-teal-600 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-emerald-900/20">
                                <FileSpreadsheet className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-2xl font-black mb-3 text-white">Universal CSV</h3>
                            <p className="text-slate-400 font-medium text-sm leading-relaxed">Not on Meta? Upload any CSV export (TikTok, Google, LinkedIn). Our engine normalizes and audits it.</p>
                        </div>
                    </div>

                    {/* Card 4: Creative (Medium) */}
                    <div className="md:col-span-2 bg-[#0B1021] border border-white/10 rounded-[2.5rem] p-10 relative overflow-hidden group hover:border-rose-500/50 transition-all duration-500">
                        <div className="relative z-10">
                            <div className="w-14 h-14 bg-gradient-to-br from-rose-600 to-orange-600 rounded-2xl flex items-center justify-center mb-6 shadow-xl shadow-rose-900/20">
                                <Target className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-2xl font-black mb-3 text-white">Creative Studio</h3>
                            <p className="text-slate-400 font-medium text-sm leading-relaxed">Computer Vision analyzes your visual assets. AI generates new scripts, images, and video concepts.</p>
                        </div>
                    </div>

                </div>
            </div>
        </section>
    );
};
