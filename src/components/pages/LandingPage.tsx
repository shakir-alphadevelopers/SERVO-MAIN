
import React, { useState, useEffect } from 'react';
import {
    Rocket, Sparkles, CheckCircle2, ArrowRight, ShieldCheck,
    BarChart3, Zap, Globe, Layout, ChevronRight, Menu, X,
    Facebook, FileSpreadsheet, Brain, Target, Play, TrendingUp, HelpCircle, ChevronDown,
    Database, Search, Lock, Layers, ShieldAlert, RefreshCw, Activity, Users, ShoppingBag, Video, MessageSquare, Quote, MousePointer2,
    PieChart, GitCommit, AlertCircle, MonitorPlay, Check
} from 'lucide-react';
import { AppMode, SubscriptionTier } from '@/types';
import { TIER_CONFIG } from '@/config/tiers';

// --- AUTHENTIC LOGO COMPONENTS ---
import servoLogo from '@/assets/servo_logo.jpg';
import { FeaturesGrid } from '../landing/FeaturesGrid';
import { HowItWorks } from '../landing/HowItWorks';
import { DemoDashboard } from '../landing/DemoDashboard';



interface LandingPageProps {
    onLogin: () => void;
    onGetStarted: () => void;
    onNavigate: (mode: AppMode) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onLogin, onGetStarted, onNavigate }) => {
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [activeFaq, setActiveFaq] = useState<number | null>(null);
    const [activeMockupTab, setActiveMockupTab] = useState(0);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 20);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollTo = (id: string) => {
        const el = document.getElementById(id);
        if (el) {
            // Offset -120 to center it better below the sticky nav
            const y = el.getBoundingClientRect().top + window.pageYOffset - 120;
            window.scrollTo({ top: y, behavior: 'smooth' });
            setMobileMenuOpen(false);
        }
    };

    const TESTIMONIALS = [
        {
            text: "We cut our CPA by 40% in the first week. The AI found audience overlaps we didn't even know existed.",
            author: "Sarah Jenkins",
            role: "CMO at GlowOrganic",
            avatar: "SJ"
        },
        {
            text: "Finally, a tool that explains 'Why' performance dropped, not just 'What' happened. The deep-dive reports are insane.",
            author: "Marcus Thorne",
            role: "Head of Growth, FinTech Co",
            avatar: "MT"
        },
        {
            text: "I used to spend 10 hours a week on reporting. Servo does it in 30 seconds. The Advanced plan is a no-brainer.",
            author: "Elena V.",
            role: "Agency Founder",
            avatar: "EV"
        }
    ];

    const FAQS = [
        {
            q: "Why should I trust AI with my ad budget?",
            a: "Servo doesn't just 'guess'. It uses the same probabilistic modeling used by hedge funds. We analyze 15+ dimensions of your data simultaneously to find mathematical inefficiencies that a human eye misses. You retain full control—we just highlight exactly where the money is leaking."
        },
        {
            q: "Does this work for small budgets (under €1k/mo)?",
            a: "Yes. In fact, smaller budgets need efficiency the most. Our 'Starter' plan is designed to help you verify your product-market fit without wasting money on bad ads. We help you make every Euro count."
        },
        {
            q: "I'm not technical. Is this hard to set up?",
            a: "It takes literally 30 seconds. Click 'Connect Facebook', approve the permission, and you're done. Or, just drag-and-drop a CSV file. If you can use email, you can use Servo."
        },
        {
            q: "How is 'Advanced' different from 'Pro'?",
            a: "Pro is perfect for solo marketers and growing brands. 'Advanced' adds multi-account support (for agencies), white-label PDF reports (to send to clients), and priority GPU processing for faster deep-dives."
        },
        {
            q: "Can I cancel anytime?",
            a: "Absolutely. No contracts, no hidden fees. You can upgrade, downgrade, or cancel directly from your dashboard instantly."
        }
    ];



    return (
        <div className="min-h-screen bg-[#020617] text-white font-sans selection:bg-indigo-500 selection:text-white overflow-x-hidden">

            {/* --- AMBIENT BACKGROUND FX --- */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '4s' }} />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/10 rounded-full blur-[120px] animate-pulse" style={{ animationDuration: '7s' }} />
                <div className="absolute top-[40%] left-[20%] w-[20%] h-[20%] bg-emerald-500/5 rounded-full blur-[100px]" />
            </div>

            {/* --- NAVIGATION --- */}
            <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-[#020617]/80 backdrop-blur-xl border-b border-white/5 py-4' : 'bg-transparent py-6'}`}>
                <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">

                    {/* Logo */}
                    <div className="flex items-center gap-3 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                        <div className="relative w-10 h-10 overflow-hidden rounded-xl shadow-lg shadow-indigo-500/20 border border-white/10 group-hover:scale-105 transition-transform">
                            <img src={servoLogo} alt="Servo Logo" className="w-full h-full object-cover" />
                        </div>
                        <span className="text-xl font-black tracking-tight text-white">Servo</span>
                    </div>

                    {/* Desktop Nav */}
                    <div className="hidden md:flex items-center gap-1 bg-white/5 p-1 rounded-full border border-white/5 backdrop-blur-md shadow-2xl">
                        {['Features', 'How it Works', 'Pricing', 'FAQ'].map((item) => (
                            <button
                                key={item}
                                onClick={() => scrollTo(item.toLowerCase().replace(/ /g, '-'))}
                                className="px-6 py-2.5 rounded-full text-xs font-bold text-slate-300 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest"
                            >
                                {item}
                            </button>
                        ))}
                    </div>

                    {/* Auth Actions */}
                    <div className="hidden md:flex items-center gap-6">
                        <button onClick={onLogin} className="text-xs font-bold text-slate-300 hover:text-white uppercase tracking-widest transition-colors">
                            Log In
                        </button>
                        <button onClick={onGetStarted} className="group relative px-6 py-3 bg-white text-slate-950 rounded-xl text-xs font-black uppercase tracking-widest overflow-hidden transition-all hover:scale-105">
                            <div className="absolute inset-0 bg-gradient-to-r from-indigo-200 via-white to-indigo-200 opacity-0 group-hover:opacity-50 transition-opacity duration-500" />
                            <span className="relative flex items-center gap-2">Get Started <ArrowRight className="w-3 h-3" /></span>
                        </button>
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button className="md:hidden text-white p-2" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                        {mobileMenuOpen ? <X /> : <Menu />}
                    </button>
                </div>

                {/* Mobile Nav Overlay */}
                {mobileMenuOpen && (
                    <div className="md:hidden absolute top-full left-0 w-full bg-[#020617] border-b border-white/10 p-6 flex flex-col gap-4 shadow-2xl animate-in slide-in-from-top-5">
                        {['Features', 'How it Works', 'Pricing', 'FAQ'].map((item) => (
                            <button key={item} onClick={() => scrollTo(item.toLowerCase().replace(/ /g, '-'))} className="text-left text-sm font-bold text-slate-300 py-3 border-b border-white/5">
                                {item}
                            </button>
                        ))}
                        <div className="flex flex-col gap-3 mt-4">
                            <button onClick={onLogin} className="w-full py-3 text-sm font-bold text-white bg-white/5 rounded-xl border border-white/5">Log In</button>
                            <button onClick={onGetStarted} className="w-full py-3 bg-indigo-600 rounded-xl text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-indigo-900/50">Get Started</button>
                        </div>
                    </div>
                )}
            </nav>

            {/* --- HERO SECTION --- */}
            <section className="relative pt-48 pb-20 px-6 overflow-hidden">
                <div className="max-w-7xl mx-auto text-center relative z-10">

                    {/* Badge */}
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-black uppercase tracking-widest text-indigo-300 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700 hover:bg-indigo-500/20 transition-colors cursor-default">
                        <Sparkles className="w-3 h-3" /> AI-Powered Ad Intelligence v2.0
                    </div>

                    {/* Headline */}
                    <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter mb-8 leading-[1.1] animate-in fade-in slide-in-from-bottom-8 duration-1000">
                        Scale Your Ads <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-white to-violet-400 animate-gradient bg-300% drop-shadow-[0_0_30px_rgba(99,102,241,0.3)]">Without The Guesswork.</span>
                    </h1>

                    {/* Subheadline */}
                    <p className="text-lg md:text-xl text-slate-400 font-medium max-w-2xl mx-auto mb-12 leading-relaxed animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-200">
                        The all-in-one intelligence suite. Connect Meta Ads, audit CSVs, and let our AI architect winning campaigns and creatives in seconds.
                    </p>

                    {/* CTA Buttons */}
                    <div className="flex flex-col md:flex-row items-center justify-center gap-6 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
                        <button onClick={onGetStarted} className="w-full md:w-auto px-10 py-5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-[0_0_40px_rgba(99,102,241,0.3)] hover:shadow-[0_0_60px_rgba(99,102,241,0.5)] hover:scale-105 flex items-center justify-center gap-3 group">
                            Start Free Trial <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                        <button onClick={() => scrollTo('demo-dashboard')} className="w-full md:w-auto px-10 py-5 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3 backdrop-blur-sm">
                            <Play className="w-4 h-4 fill-current" /> See Demo
                        </button>
                    </div>

                    {/* SOCIAL PROOF STRIP */}
                    <div className="mt-20 pt-8 border-t border-white/5 animate-in fade-in duration-1000 delay-500 flex flex-wrap justify-center gap-8 md:gap-16 opacity-60 grayscale hover:grayscale-0 transition-all">
                        <div className="flex items-center gap-3">
                            <Activity className="w-5 h-5 text-indigo-500" />
                            <div className="text-left">
                                <div className="text-lg font-black text-white">€12M+</div>
                                <div className="text-[10px] uppercase font-bold text-slate-500">Ad Spend Audited</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Users className="w-5 h-5 text-indigo-500" />
                            <div className="text-left">
                                <div className="text-lg font-black text-white">4,200+</div>
                                <div className="text-[10px] uppercase font-bold text-slate-500">Marketers Trust Us</div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Globe className="w-5 h-5 text-indigo-500" />
                            <div className="text-left">
                                <div className="text-lg font-black text-white">15+</div>
                                <div className="text-[10px] uppercase font-bold text-slate-500">Data Dimensions</div>
                            </div>
                        </div>
                    </div>

                    {/* INTERACTIVE DASHBOARD MOCKUP */}
                    <div id="demo-dashboard" className="mt-24 w-full">
                        <DemoDashboard />
                    </div>
                </div>
            </section>

            {/* --- FEATURES (BENTO GRID) --- */}
            <FeaturesGrid />

            {/* --- HOW IT WORKS (REVOLUTIONIZED) --- */}
            <HowItWorks />

            {/* --- PRICING --- */}
            <section id="pricing" className="py-32 px-6">
                <div className="max-w-7xl mx-auto text-center">
                    <div className="inline-block mb-4 px-4 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-slate-300 uppercase tracking-widest">
                        Simple Pricing
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white mb-6">Choose Your Power Level</h2>
                    <p className="text-slate-400 mb-20 max-w-xl mx-auto text-lg">Start for free, upgrade when you scale. No hidden fees. Cancel anytime.</p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
                        {Object.values(TIER_CONFIG).map((plan) => {
                            const isPopular = plan.id === SubscriptionTier.PRO;

                            return (
                                <div
                                    key={plan.id}
                                    className={`relative flex flex-col h-full p-10 rounded-[2.5rem] transition-all group ${isPopular
                                        ? 'bg-[#0f172a] border-2 border-indigo-500 transform md:-translate-y-6 shadow-[0_0_50px_rgba(99,102,241,0.15)] z-10'
                                        : 'bg-[#0f172a]/50 backdrop-blur-sm border border-white/5 hover:border-white/20'
                                        }`}
                                >
                                    {plan.badge && (
                                        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg border border-white/10 whitespace-nowrap">
                                            {plan.badge}
                                        </div>
                                    )}

                                    <div className="mb-8 text-left">
                                        <h3 className="text-3xl font-black text-white mb-2">{plan.name}</h3>
                                        <p className="text-slate-400 text-sm font-medium leading-relaxed min-h-[40px]">{plan.description}</p>
                                    </div>

                                    <div className="mb-8 text-left">
                                        <span className="text-5xl font-black text-white tracking-tighter">{plan.currency}{plan.price}</span>
                                        <span className="text-slate-500 font-bold ml-2">/ month</span>
                                    </div>

                                    <div className="space-y-5 mb-10 flex-1 text-left">
                                        {plan.features.map((feat, i) => (
                                            <div key={i} className="flex items-start gap-3 text-sm font-bold">
                                                {feat.included ? (
                                                    <div className={`p-1 rounded-full shrink-0 ${isPopular ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'}`}>
                                                        <Check className="w-3 h-3" />
                                                    </div>
                                                ) : (
                                                    <div className="p-1 rounded-full shrink-0 bg-slate-800/50 text-slate-600">
                                                        <X className="w-3 h-3" />
                                                    </div>
                                                )}
                                                <span className={feat.included ? "text-slate-200" : "text-slate-600"}>
                                                    {feat.name}
                                                    {feat.included && feat.limit ? <span className="text-slate-500 ml-1">({feat.limit})</span> : ''}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <button
                                        onClick={onGetStarted}
                                        className={`w-full py-4 font-black rounded-2xl uppercase tracking-widest text-xs transition-all ${isPopular
                                            ? 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg hover:shadow-indigo-500/25 hover:scale-[1.02]'
                                            : 'bg-white/5 hover:bg-white/10 text-white border border-white/10'
                                            }`}
                                    >
                                        {plan.id === SubscriptionTier.FREE ? 'Get Started Free' : `Get ${plan.name} Plan`}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* --- TESTIMONIALS (WALL OF LOVE) --- */}
            <section className="py-20 px-6">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-black text-white mb-4">Trusted by Modern Marketers</h2>
                        <p className="text-slate-400">Join thousands of creators who stopped guessing.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {TESTIMONIALS.map((t, i) => (
                            <div key={i} className="bg-white/5 p-8 rounded-[2rem] border border-white/5 relative hover:-translate-y-2 transition-transform duration-300">
                                <Quote className="w-8 h-8 text-indigo-500 mb-6 opacity-50" />
                                <p className="text-slate-300 font-medium leading-relaxed mb-8">"{t.text}"</p>
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-xs font-black text-white">
                                        {t.avatar}
                                    </div>
                                    <div>
                                        <div className="text-white font-bold text-sm">{t.author}</div>
                                        <div className="text-indigo-400 text-xs font-medium uppercase tracking-wider">{t.role}</div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* --- FAQ SECTION (INTERACTIVE) --- */}
            <section id="faq" className="py-20 px-6 bg-white/[0.02]">
                <div className="max-w-3xl mx-auto">
                    <div className="text-center mb-12">
                        <h2 className="text-4xl font-black tracking-tight text-white mb-4">Common Questions</h2>
                        <p className="text-slate-400">Everything you need to know about the product and billing.</p>
                    </div>

                    <div className="space-y-4">
                        {FAQS.map((faq, i) => (
                            <div
                                key={i}
                                className={`bg-white/5 border border-white/5 rounded-3xl overflow-hidden transition-all duration-300 ${activeFaq === i ? 'bg-white/10 border-indigo-500/30' : 'hover:border-white/20'}`}
                            >
                                <button
                                    onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                                    className="flex items-center justify-between w-full p-6 text-left"
                                >
                                    <span className="font-bold text-slate-200 text-lg">{faq.q}</span>
                                    <div className={`p-2 rounded-full transition-all duration-300 ${activeFaq === i ? 'bg-indigo-600 rotate-180' : 'bg-white/10'}`}>
                                        <ChevronDown className="w-4 h-4 text-white" />
                                    </div>
                                </button>
                                <div
                                    className={`px-6 text-sm text-slate-400 font-medium leading-relaxed overflow-hidden transition-all duration-300 ${activeFaq === i ? 'max-h-48 pb-8 opacity-100' : 'max-h-0 opacity-0'}`}
                                >
                                    <p className="border-t border-white/10 pt-4">{faq.a}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* --- CTA SECTION --- */}
            <section className="py-20 px-6">
                <div className="max-w-5xl mx-auto bg-gradient-to-br from-indigo-900 to-[#0f172a] rounded-[3rem] p-12 md:p-24 text-center relative overflow-hidden shadow-2xl border border-white/10 group">
                    {/* Animated Grid Background */}
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5 group-hover:opacity-10 transition-opacity duration-1000"></div>

                    <div className="relative z-10">
                        <h2 className="text-4xl md:text-7xl font-black tracking-tighter mb-8 text-white">Ready to automate <br /><span className="text-indigo-400">your growth?</span></h2>
                        <p className="text-indigo-200 text-lg md:text-xl mb-12 max-w-xl mx-auto font-medium">Join smart marketers who use Servo to audit, generate, and optimize campaigns in minutes, not days.</p>
                        <button onClick={onGetStarted} className="px-12 py-6 bg-white text-indigo-950 font-black rounded-2xl uppercase tracking-widest text-sm hover:bg-indigo-50 transition-all transform hover:scale-105 shadow-[0_0_40px_rgba(255,255,255,0.2)]">
                            Get Started Now
                        </button>
                    </div>
                </div>
            </section>

            {/* --- FOOTER --- */}
            <footer className="py-12 border-t border-white/5 bg-[#010409]">
                <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 overflow-hidden rounded-lg">
                            <img src={servoLogo} alt="Servo Logo" className="w-full h-full object-cover" />
                        </div>
                        <span className="font-black text-lg text-white">Servo</span>
                    </div>
                    <div className="text-slate-500 text-xs font-bold">
                        © {new Date().getFullYear()} Servo Intelligence. Built for the future.
                    </div>
                    <div className="flex gap-8">
                        <a href="/privacy-policy" className="text-xs font-bold text-slate-500 hover:text-white transition-colors uppercase tracking-widest">Privacy Policy</a>
                        <a href="/terms" className="text-xs font-bold text-slate-500 hover:text-white transition-colors uppercase tracking-widest">Terms of Service</a>
                        <a href="/support" className="text-xs font-bold text-slate-500 hover:text-white transition-colors uppercase tracking-widest">Support</a>
                    </div>
                </div>
            </footer>

        </div>
    );
};
