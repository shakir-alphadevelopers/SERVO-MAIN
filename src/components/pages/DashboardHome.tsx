
import React, { useState } from 'react';
import { UserProfile, SavedReport } from '@/services/core/dbService';
import { SubscriptionTier, AppMode } from '@/types';
import { getTierConfig } from '@/config/tiers';
import {
    Rocket, FileSpreadsheet, Facebook, Zap, ShieldCheck,
    ArrowRight, Lock, LogOut, Settings, AlertTriangle,
    LayoutDashboard, Image as ImageIcon, Brain, X, Info, FolderOpen, Search, BarChart3, FlaskConical
} from 'lucide-react';
import { MagneticCard, MagneticButton } from '@/components/shared/ui/MagneticComponents';
import { Card } from '@/components/shared/ui/UIComponents';
import "@/styles/liquid-glass.css";
import { isAdmin, isBeta } from '@/config/admin';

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
        <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743l-.002-.001.002.001a2.895 2.895 0 0 1 3.183-4.51v-3.5a6.329 6.329 0 0 0-5.394 10.692 6.33 6.33 0 0 0 10.857-4.424V8.687a8.182 8.182 0 0 0 4.773 1.526V6.79a4.831 4.831 0 0 1-1.003-.104z" fill="#0F172A" />
    </svg>
);

const LinkedInLogo = () => (
    <svg viewBox="0 0 48 48" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M42 4H6C4.89543 4 4 4.89543 4 6V42C4 43.1046 4.89543 44 6 44H42C43.1046 44 44 43.1046 44 42V6C44 4.89543 43.1046 4 42 4Z" fill="#0077B5" />
        <path d="M12 19H17V36H12V19ZM14.5 12C16.16 12 17.5 13.34 17.5 15C17.5 16.66 16.16 18 14.5 18C12.84 18 11.5 16.66 11.5 15C11.5 13.34 12.84 12 14.5 12ZM20 19H25V21.5C25 21.5 26.63 18.5 30.5 18.5C34.37 18.5 36 21.5 36 26.5V36H31V27.5C31 25.5 30.5 23 28 23C25.5 23 25 25.5 25 27.5V36H20V19Z" fill="white" />
    </svg>
);

interface DashboardHomeProps {
    profile: UserProfile;
    history: SavedReport[];
    onNavigate: (mode: AppMode) => void;
    onLogout: () => void;
    onOpenProfile: () => void;
    onOpenBilling: () => void;
    onOpenPricing: () => void;
    onSelectReport?: (report: SavedReport) => void;
}

// Helper to safely format dates from Firestore Timestamp or Date strings
const formatResetDate = (dateVal: any): string | null => {
    if (!dateVal) return null;

    try {
        let dateObj: Date;
        if (dateVal.seconds) {
            dateObj = new Date(dateVal.seconds * 1000);
        } else {
            dateObj = new Date(dateVal);
        }

        if (isNaN(dateObj.getTime())) return null;

        // "Feb 12" format
        return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch (e) {
        return null;
    }
};

export const DashboardHome: React.FC<DashboardHomeProps> = ({
    profile,
    history,
    onNavigate,
    onLogout,
    onOpenProfile,
    onOpenBilling,
    onOpenPricing,
    onSelectReport
}) => {
    const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
    const [isIntegrationsModalOpen, setIsIntegrationsModalOpen] = useState(false);


    // --- TIER CONFIGURATION ---
    const activeTier = profile.tier || SubscriptionTier.FREE;
    const tierConfig = getTierConfig(activeTier);

    // --- USAGE LOGIC ---
    const limit = profile.creditsLimit || tierConfig.creditsLimit;
    const used = profile.creditsUsed ?? 0;
    const remaining = Math.max(0, limit - used);
    const usagePercent = Math.min(100, (used / limit) * 100);

    const isLimitReached = used >= limit;
    const isNearLimit = !isLimitReached && usagePercent >= 80;

    // --- SUBSCRIPTION STATUS LOGIC ---
    const resetDate = formatResetDate(profile.billingCycleEnd);
    const isCanceled = profile.cancelAtPeriodEnd === true;
    const isPastDue = profile.status === 'past_due';
    const isTrial = profile.status === 'trialing';

    let renewalText = "Loading reset date...";

    if (resetDate) {
        if (isPastDue) {
            renewalText = "Payment Issue";
        } else if (isCanceled) {
            renewalText = `Access until ${resetDate}`;
        } else if (isTrial) {
            renewalText = `Trial ends ${resetDate}`;
        } else {
            // Standard Active or Free
            renewalText = activeTier === SubscriptionTier.FREE
                ? `Resets on ${resetDate}`
                : `Renews on ${resetDate}`;
        }
    }

    // --- META STATUS ---
    const isMetaConnected = profile.connectedPlatforms?.includes('facebook') || profile.connectedPlatforms?.includes('Meta');

    // --- SKELETON LOADING ---
    const isLoading = !profile.uid;

    // --- UI HELPERS ---
    const getUsageBarColor = () => {
        if (isLimitReached) return 'bg-rose-500';
        if (isNearLimit) return 'bg-amber-500';
        return 'bg-indigo-600';
    };

    const getMetaStatusBadge = () => {
        if (activeTier === SubscriptionTier.FREE) return <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest"><Lock className="w-3 h-3 inline mr-1" /> Locked</span>;
        if (isMetaConnected) return <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-1"><div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" /> Active</span>;
        return <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Not Connected</span>;
    };

    const getPlanFooter = () => {
        if (activeTier === SubscriptionTier.FREE) return "Free plan · Upgrade to unlock automation";
        if (activeTier === SubscriptionTier.PRO) return `Pro plan · ${limit} analyses/month · Automation enabled`;
        if (activeTier === SubscriptionTier.ADVANCED) return `Advanced plan · ${limit} analyses/month · Agency features`;
        return "Cervo Intelligence";
    };

    const handleAnalysisStart = (mode: AppMode) => {
        // Feature gating removed for Creative/Strategy as they are now credit-based for all tiers
        setIsAnalysisModalOpen(false);
        onNavigate(mode);
    };

    return (
        <div className="max-w-6xl mx-auto px-4 py-12 animate-in fade-in duration-500 relative">

            {/* --- HEADER --- */}
            <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
                <div className="flex-1">
                    <h1 className="text-4xl font-black text-slate-900 mb-2">
                        Welcome back, {profile.displayName?.split(' ')[0] || "Marketer"}
                    </h1>
                    <p className="text-slate-500 font-medium">Here is what's happening with your ad accounts today.</p>
                </div>

                <div className="flex flex-col md:items-end gap-3">
                    {/* Plan Badge & Billing Info */}
                    <div
                        onClick={onOpenBilling}
                        className="group cursor-pointer text-right"
                    >
                        <div className="flex items-center justify-end gap-3 mb-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Plan</span>
                            <div className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all shadow-sm group-hover:shadow-md ${tierConfig.color} ${tierConfig.textColor} ${tierConfig.borderColor}`}>
                                {tierConfig.name} Tier
                            </div>
                        </div>
                        {/* Only show next date logic if we have a valid date and not free/locked */}
                        {activeTier !== SubscriptionTier.FREE && resetDate && (
                            <div className={`text-[10px] font-medium transition-colors flex items-center justify-end gap-1 ${isCanceled ? 'text-amber-600' : 'text-slate-400 group-hover:text-indigo-500'}`}>
                                {renewalText} <ArrowRight className="w-2 h-2" />
                            </div>
                        )}
                    </div>

                    {/* Main Actions */}
                    <div className="flex items-center gap-3 mt-1">
                        {activeTier === SubscriptionTier.FREE && (
                            <button onClick={onOpenPricing} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-[10px] uppercase tracking-widest shadow-lg shadow-indigo-200 transition-all flex items-center gap-2">
                                <Zap className="w-3 h-3" /> Upgrade
                            </button>
                        )}

                        <button onClick={onOpenProfile} className="p-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-500 rounded-xl transition-all" title="Settings">
                            <Settings className="w-4 h-4" />
                        </button>

                        {/* ✅ ADMIN / BETA LINK */}
                        {(isAdmin(profile.email) || isBeta(profile.email)) && (
                            <button
                                onClick={() => onNavigate(AppMode.ADMIN_BETA)}
                                className="p-2.5 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all"
                                title="Admin / Analyst Area"
                            >
                                <ShieldCheck className="w-4 h-4" />
                            </button>
                        )}

                        {/* ✅ DEV: STORAGE TEST */}
                        {(isAdmin(profile.email) || isBeta(profile.email)) && (
                            <>
                                <button
                                    onClick={() => onNavigate(AppMode.STORAGE_TEST)}
                                    className="p-2.5 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all"
                                    title="Dev: Storage Test"
                                >
                                    <span className="font-bold text-xs">TEST</span>
                                </button>
                                <button
                                    onClick={() => onNavigate('TEST_DNA' as AppMode)}
                                    className="p-2.5 bg-indigo-50 border border-indigo-100 hover:bg-indigo-100 text-indigo-600 rounded-xl transition-all"
                                    title="Dev: DNA Verification"
                                >
                                    <span className="font-bold text-xs">DNA</span>
                                </button>
                            </>
                        )}

                        <button onClick={onLogout} className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-rose-50 text-slate-500 hover:text-rose-500 font-bold rounded-xl text-[10px] uppercase tracking-widest transition-all flex items-center gap-2">
                            <LogOut className="w-3 h-3" /> Sign Out
                        </button>
                    </div>
                </div>
            </div>

            {/* --- USAGE & QUICK ACTIONS GRID --- */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">

                {/* 1. USAGE CARD */}
                <MagneticCard tiltStrength={12} className="md:col-span-1 lg:col-span-1 min-h-[280px] h-full">
                    <Card premium={true} hover={true} className={`p-6 relative overflow-hidden flex flex-col justify-between h-full ${isLimitReached ? 'border-rose-200' : ''}`}>
                        {isLoading ? (
                            <div className="animate-pulse space-y-4">
                                <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                                <div className="h-8 bg-slate-200 rounded w-1/2"></div>
                                <div className="h-4 bg-slate-200 rounded w-full"></div>
                            </div>
                        ) : (
                            <>
                                {/* Background Decor */}
                                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                                    <Rocket className={`w-24 h-24 ${isLimitReached ? 'text-rose-500' : 'text-indigo-600'}`} />
                                </div>

                                <div className="relative z-10 flex flex-col h-full">
                                    <div className="flex justify-between items-start mb-6">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Monthly Usage</span>
                                        {/* Badge logic for remaining */}
                                        <div className={`text-[10px] font-bold px-3 py-1 rounded-full ${isLimitReached ? 'bg-rose-100 text-rose-600' : isNearLimit ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-600'}`}>
                                            {isLimitReached ? 'Limit Reached' : `${remaining} left`}
                                        </div>
                                    </div>

                                    <div className="mt-auto space-y-5">
                                        <div>
                                            <div className="flex items-baseline gap-1 mb-2">
                                                <span className={`text-5xl font-black ${isLimitReached ? 'text-rose-600' : 'text-slate-900'} tracking-tighter`}>{used}</span>
                                                <span className="text-sm font-bold text-slate-400">/ {limit} used</span>
                                            </div>

                                            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-100">
                                                <div
                                                    className={`h-full transition-all duration-1000 ease-out ${getUsageBarColor()}`}
                                                    style={{ width: `${usagePercent}%` }}
                                                ></div>
                                            </div>
                                        </div>

                                        {isLimitReached ? (
                                            <div className="flex flex-col gap-2">
                                                <p className="text-xs font-bold text-rose-500 flex items-center gap-2">
                                                    <AlertTriangle className="w-3 h-3" /> Plan limit reached.
                                                </p>
                                                <button onClick={onOpenPricing} className="text-left text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 transition-colors underline decoration-2 underline-offset-4">
                                                    {activeTier === SubscriptionTier.ADVANCED ? 'Contact Sales' : 'Upgrade Plan'} &rarr;
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col gap-1.5 h-auto"> {/* Changed to flex-col to prevent overlap */}

                                                {/* Status Badges Row */}
                                                <div className="flex flex-wrap gap-2">
                                                    {isCanceled && (
                                                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-600 text-[9px] font-black uppercase tracking-widest border border-amber-100">
                                                            Cancels Soon
                                                        </span>
                                                    )}
                                                    {isPastDue && (
                                                        <span onClick={onOpenBilling} className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 text-[9px] font-black uppercase tracking-widest border border-rose-100 cursor-pointer hover:bg-rose-100 transition-colors">
                                                            Fix Payment
                                                        </span>
                                                    )}
                                                    {!isCanceled && !isPastDue && isNearLimit && (
                                                        <span className="text-[9px] font-bold text-amber-500 uppercase tracking-widest animate-pulse">Running Low</span>
                                                    )}
                                                </div>

                                                <p className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                                                    {renewalText}
                                                </p>
                                            </div>
                                        )}

                                        {/* ✅ NEW: Dual Usage Stats (if workspace data exists) */}
                                        {profile.workspaceCreditsUsed !== undefined && profile.workspaceCreditsUsed > 0 && (
                                            <div className="flex items-center gap-4 mt-2 pt-3 border-t border-slate-100">
                                                <div>
                                                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Your Spend</div>
                                                    <div className="text-xs font-black text-slate-700">{profile.personalCreditsUsed ?? 0}</div>
                                                </div>
                                                <div className="h-6 w-px bg-slate-100" />
                                                <div>
                                                    <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Workspace</div>
                                                    <div className="text-xs font-black text-slate-700">{profile.workspaceCreditsUsed ?? 0}</div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </Card>
                </MagneticCard>

                {/* 2. START ANALYSIS ACTION (CSV/IMG/IND) */}
                <MagneticCard tiltStrength={15} glowOnHover={!isLimitReached} className="min-h-[280px] h-full">
                    <div
                        onClick={!isLimitReached ? () => setIsAnalysisModalOpen(true) : undefined}
                        className={`p-6 rounded-[2rem] shadow-xl transition-all duration-300 flex flex-col justify-between group relative overflow-hidden h-full ${isLimitReached
                            ? 'bg-slate-100 cursor-not-allowed opacity-80'
                            : 'bg-slate-900 shadow-slate-200 cursor-pointer hover-lift'
                            }`}
                    >
                        {isLimitReached && (
                            <div className="absolute inset-0 z-20 bg-white/50 backdrop-blur-[1px] flex items-center justify-center">
                                <div className="bg-white px-4 py-2 rounded-xl shadow-lg border border-slate-100 text-xs font-black text-rose-500 flex items-center gap-2">
                                    <Lock className="w-3 h-3" /> Limit Reached
                                </div>
                            </div>
                        )}

                        <div className="flex justify-between items-start mb-8 relative z-10">
                            <div className={`p-4 rounded-2xl transition-colors ${isLimitReached ? 'bg-slate-200' : 'bg-white/10 group-hover:bg-white/20 backdrop-blur-sm'}`}>
                                <FileSpreadsheet className={`w-8 h-8 ${isLimitReached ? 'text-slate-400' : 'text-white'}`} />
                            </div>
                            {!isLimitReached && <ArrowRight className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors" />}
                        </div>
                        <div className="relative z-10 mt-auto">
                            <h3 className={`font-black text-xl mb-2 ${isLimitReached ? 'text-slate-400' : 'text-white'}`}>New Analysis</h3>
                            <p className={`text-sm font-medium leading-relaxed ${isLimitReached ? 'text-slate-400' : 'text-slate-400'}`}>
                                Analyze CSV files, creative assets, or run market simulations.
                            </p>
                        </div>
                    </div>
                </MagneticCard>

                {/* 3. API INTEGRATIONS - UPDATED PRO */}
                <MagneticCard tiltStrength={15} glowOnHover={activeTier !== SubscriptionTier.FREE} className="min-h-[280px] h-full">
                    <div
                        onClick={() => setIsIntegrationsModalOpen(true)}
                        className={`p-6 rounded-[2rem] border transition-all duration-300 flex flex-col justify-between relative overflow-hidden group cursor-pointer hover-lift h-full ${activeTier === SubscriptionTier.FREE
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-200'
                            }`}
                    >
                        {/* Lock Overlay for Free Tier */}
                        {activeTier === SubscriptionTier.FREE && (
                            <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] flex items-center justify-center z-20">
                                <div className="bg-white px-6 py-3 rounded-2xl shadow-lg border border-slate-100 flex items-center gap-3 text-xs font-black uppercase tracking-widest text-slate-900 transform group-hover:scale-110 transition-transform">
                                    <Lock className="w-4 h-4 text-indigo-500" /> Pro Feature
                                </div>
                            </div>
                        )}

                        <div className="flex justify-between items-start relative z-10 mb-6">
                            <div className={`p-4 rounded-2xl ${activeTier === SubscriptionTier.FREE ? 'bg-blue-100 text-blue-600' : 'bg-white/20 text-white backdrop-blur-sm'}`}>
                                <Zap className="w-8 h-8" />
                            </div>

                            {/* Active Status Badge */}
                            <div className="bg-white/10 px-3 py-1 rounded-full backdrop-blur-md">
                                {getMetaStatusBadge()}
                            </div>
                        </div>

                        <div className="relative z-10 mt-auto">
                            <h3 className={`font-black text-xl mb-3 ${activeTier === SubscriptionTier.FREE ? 'text-slate-900' : 'text-white'}`}>API Integrations</h3>

                            <div className="space-y-3">
                                <div className={`flex items-center justify-between p-2 rounded-xl transition-all ${activeTier === SubscriptionTier.FREE ? 'hover:bg-white' : 'hover:bg-white/10'}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${activeTier === SubscriptionTier.FREE ? 'bg-blue-100 text-blue-600' : 'bg-white/10'}`}>
                                            <Facebook className="w-5 h-5" />
                                        </div>
                                        <span className={`text-xs font-bold ${activeTier === SubscriptionTier.FREE ? 'text-slate-700' : 'text-blue-50'}`}>Meta Ads</span>
                                    </div>
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-widest ${activeTier === SubscriptionTier.FREE ? 'bg-emerald-100 text-emerald-600' : 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'}`}>Beta</span>
                                </div>

                                <div className={`flex items-center justify-between p-2 rounded-xl transition-all ${activeTier === SubscriptionTier.FREE ? 'hover:bg-white' : 'hover:bg-white/10'}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-8 h-8 rounded-lg p-1.5 flex items-center justify-center ${activeTier === SubscriptionTier.FREE ? 'bg-slate-100 opacity-60' : 'bg-white/10 opacity-60'}`}>
                                            <GoogleAdsLogo />
                                        </div>
                                        <span className={`text-xs font-bold ${activeTier === SubscriptionTier.FREE ? 'text-slate-400' : 'text-blue-200/60'}`}>Google Ads</span>
                                    </div>
                                    <span className="text-[9px] uppercase tracking-widest opacity-60">Soon</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </MagneticCard>

                {/* 4. AUDIT SEARCH & AI INSIGHTS */}
                <MagneticCard tiltStrength={15} glowOnHover={!isLimitReached} className="md:col-span-2 lg:col-span-1 min-h-[280px] h-full flex flex-col gap-4">
                    {/* TOP HALF: Performance Intelligence (Existing) */}
                    {(() => {
                        const hasAccess = isAdmin(profile.email) || isBeta(profile.email);
                        const isAccessible = hasAccess && !isLimitReached;

                        return (
                            <div
                                onClick={isAccessible ? () => onNavigate(AppMode.PERFORMANCE_INTELLIGENCE) : undefined}
                                className={`flex-1 p-5 rounded-[1.5rem] border transition-all duration-300 flex flex-col justify-between relative overflow-hidden ${isAccessible
                                    ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-200 cursor-pointer hover-lift group'
                                    : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                                    }`}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className={`font-black text-lg ${isAccessible ? 'text-white' : 'text-slate-400'}`}>Deep Audit</h3>
                                    <div className={`p-2 rounded-xl ${isAccessible ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-400'}`}>
                                        <Search className="w-5 h-5" />
                                    </div>
                                </div>
                                <p className={`text-xs font-medium leading-relaxed ${isAccessible ? 'text-purple-100' : 'text-slate-400'}`}>
                                    Autonomous account analysis
                                </p>
                            </div>
                        );
                    })()}

                    {/* BOTTOM HALF: AI Creative Insights & Campaign Core */}
                    <div className="flex flex-col gap-4">
                        {/* 1. Creative Insights */}
                        <div
                            onClick={() => onNavigate(AppMode.AI_INSIGHTS)}
                            className={`flex-1 p-5 rounded-[1.5rem] border transition-all duration-300 flex flex-col justify-between relative overflow-hidden cursor-pointer hover-lift group bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-black text-lg text-slate-900 group-hover:text-indigo-600 transition-colors">Creative Insights</h3>
                                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                                    <BarChart3 className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-xs font-medium leading-relaxed text-slate-500">
                                Visual patterns & recommendations
                            </p>
                        </div>

                        {/* 2. Campaign Management (Phase 11) */}
                        <div
                            onClick={() => onNavigate(AppMode.CAMPAIGNS)}
                            className={`flex-1 p-5 rounded-[1.5rem] border transition-all duration-300 flex flex-col justify-between relative overflow-hidden cursor-pointer hover-lift group bg-white border-slate-200 hover:border-emerald-300 hover:shadow-md`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-black text-lg text-slate-900 group-hover:text-emerald-600 transition-colors">Campaigns</h3>
                                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                                    <FolderOpen className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-xs font-medium leading-relaxed text-slate-500">
                                Manage projects & assets
                            </p>
                        </div>

                        {/* 3. A/B Tests (Phase 14) */}
                        <div
                            onClick={() => onNavigate(AppMode.AB_TESTS)}
                            className={`flex-1 p-5 rounded-[1.5rem] border transition-all duration-300 flex flex-col justify-between relative overflow-hidden cursor-pointer hover-lift group bg-white border-slate-200 hover:border-blue-300 hover:shadow-md`}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-black text-lg text-slate-900 group-hover:text-blue-600 transition-colors">A/B Tests</h3>
                                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                                    <FlaskConical className="w-5 h-5" />
                                </div>
                            </div>
                            <p className="text-xs font-medium leading-relaxed text-slate-500">
                                Test creatives & optimize performance
                            </p>
                        </div>
                    </div>
                </MagneticCard>
            </div>

            {/* --- RECENT HISTORY --- */}
            <div className="mb-12">
                <div className="flex items-center justify-between mb-8">
                    <h3 className="text-2xl font-black text-slate-900">Recent Reports</h3>
                    <button onClick={() => onNavigate(AppMode.LIBRARY)} className="text-xs font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-widest transition-colors flex items-center gap-1 group">
                        View Library <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                    </button>
                </div>

                {history.length === 0 ? (
                    <div className="p-16 bg-slate-50 rounded-[2.5rem] border border-slate-200 border-dashed flex flex-col items-center justify-center text-center">
                        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm text-slate-300 mb-6">
                            <LayoutDashboard className="w-8 h-8" />
                        </div>
                        <h4 className="text-lg font-bold text-slate-900 mb-2">No analysis history yet.</h4>
                        <p className="text-slate-500 font-medium mb-8 max-w-sm">Start your first audit to uncover hidden performance opportunities.</p>

                        <div className="flex gap-4">
                            <button
                                onClick={() => setIsAnalysisModalOpen(true)}
                                className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg flex items-center gap-2"
                            >
                                <FileSpreadsheet className="w-4 h-4" /> Start Analysis
                            </button>

                            <button
                                onClick={() => onNavigate(AppMode.LIBRARY)}
                                className="px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all border flex items-center gap-2 bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            >
                                <FolderOpen className="w-4 h-4" /> View Library
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {history.slice(0, 4).map((report) => (
                            <MagneticCard key={report.id} tiltStrength={10} className="h-full">
                                <Card premium={true} hover={true} onClick={() => onSelectReport ? onSelectReport(report) : onNavigate(AppMode.LIBRARY)} className="p-8 cursor-pointer flex flex-col h-full">
                                    <div className="flex justify-between items-start mb-6">
                                        <div className="p-3 bg-slate-50 rounded-2xl text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                                            {report.source === 'META' ? <Facebook className="w-5 h-5" /> : <FileSpreadsheet className="w-5 h-5" />}
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">{new Date(report.createdAt.seconds * 1000).toLocaleDateString()}</span>
                                    </div>
                                    <h4 className="font-bold text-slate-900 text-lg mb-2 line-clamp-1 group-hover:text-indigo-600 transition-colors">{report.datasetName}</h4>
                                    <p className="text-xs text-slate-500 font-medium mb-6 line-clamp-2 leading-relaxed flex-1">{report.summary}</p>
                                    <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                                        <div className={`h-2 w-2 rounded-full ${report.score > 70 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Score: {report.score}</span>
                                    </div>
                                </Card>
                            </MagneticCard>
                        ))}
                    </div>
                )}
            </div>

            {/* --- PLAN SUMMARY FOOTER --- */}
            <div className="text-center border-t border-slate-200 pt-8">
                <p className="text-xs font-bold text-slate-400 flex items-center justify-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" /> {getPlanFooter()}
                </p>
            </div>

            {/* --- NEW ANALYSIS MODAL --- */}
            {isAnalysisModalOpen && (
                <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="liquid-glass-premium w-full max-w-4xl rounded-[3rem] p-12 shadow-2xl relative border border-white/20">
                        <button
                            onClick={() => setIsAnalysisModalOpen(false)}
                            className="absolute top-8 right-8 p-3 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>

                        <div className="text-center mb-12">
                            <h2 className="text-3xl font-black text-slate-900 mb-3">Choose Analysis Type</h2>
                            <p className="text-slate-500 font-medium">Select a data source. Each analysis consumes <span className="text-indigo-600 font-bold">1 credit</span> from your monthly limit.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {/* 1. CSV (Always Active) */}
                            <MagneticCard tiltStrength={12}>
                                <Card premium={true} hover={true} onClick={() => handleAnalysisStart(AppMode.UPLOAD)} className="p-8 text-left cursor-pointer flex flex-col h-full">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 text-indigo-600 group-hover:text-white group-hover:bg-indigo-600 transition-colors">
                                        <FileSpreadsheet className="w-8 h-8" />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-900 mb-2">CSV Analysis</h3>
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6 flex-1">
                                        Upload raw export files from any platform. Best for deep-diving into historical data.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                                    </div>
                                </Card>
                            </MagneticCard>

                            {/* 2. Creative (Unlocked for Free) */}
                            <MagneticCard tiltStrength={12}>
                                <Card premium={true} hover={true} onClick={() => handleAnalysisStart(AppMode.CREATIVE_STUDIO)} className="p-8 text-left cursor-pointer flex flex-col h-full relative overflow-hidden">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 text-rose-500 group-hover:text-white group-hover:bg-rose-500 transition-colors">
                                        <ImageIcon className="w-8 h-8" />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-900 mb-2">Creative Audit</h3>
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6 flex-1">
                                        Upload image assets. AI analyzes visual patterns, stopping power, and brand alignment.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                                    </div>
                                </Card>
                            </MagneticCard>

                            {/* 3. Strategy (Unlocked for Free) */}
                            <MagneticCard tiltStrength={12}>
                                <Card premium={true} hover={true} onClick={() => handleAnalysisStart(AppMode.GENERATE)} className="p-8 text-left cursor-pointer flex flex-col h-full relative overflow-hidden">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 text-emerald-600 group-hover:text-white group-hover:bg-emerald-600 transition-colors">
                                        <Brain className="w-8 h-8" />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-900 mb-2">Strategy Sim</h3>
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed mb-6 flex-1">
                                        No data? No problem. AI generates a full market strategy based on your industry inputs.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        <div className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                                    </div>
                                </Card>
                            </MagneticCard>

                        </div>
                    </div>
                </div>
            )}

            {/* --- API INTEGRATIONS MODAL --- */}
            {isIntegrationsModalOpen && (
                <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="liquid-glass-premium w-full max-w-5xl rounded-[3rem] p-12 shadow-2xl relative border border-white/20">
                        <button
                            onClick={() => setIsIntegrationsModalOpen(false)}
                            className="absolute top-8 right-8 p-3 bg-slate-50 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>

                        <div className="text-center mb-12">
                            <h2 className="text-3xl font-black text-slate-900 mb-3">API Integrations</h2>
                            <p className="text-slate-500 font-medium">Connect your ad accounts to sync data automatically.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {/* 1. Meta Ads (Active) */}
                            <MagneticCard tiltStrength={12}>
                                <Card premium={true} hover={true} onClick={() => { setIsIntegrationsModalOpen(false); onNavigate(AppMode.META_SELECT); }} className="p-8 text-left cursor-pointer flex flex-col h-full !bg-blue-600 text-white shadow-xl shadow-blue-200">
                                    <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-sm w-fit mb-6">
                                        <Facebook className="w-16 h-16 text-white" />
                                    </div>
                                    <h3 className="text-xl font-black mb-2">Meta Ads</h3>
                                    <p className="text-xs text-blue-100 font-medium leading-relaxed mb-6 flex-1">
                                        Connect Facebook & Instagram Ads for automated audits.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-blue-200">
                                        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Available
                                    </div>
                                </Card>
                            </MagneticCard>

                            {/* 2. Google Ads (Soon) */}
                            <MagneticCard tiltStrength={5}>
                                <div className="p-8 text-left flex flex-col h-full bg-slate-50 rounded-[2rem] border border-slate-200 opacity-70 cursor-not-allowed">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 opacity-60">
                                        <GoogleAdsLogo />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-400 mb-2">Google Ads</h3>
                                    <p className="text-xs text-slate-400 font-medium leading-relaxed mb-6 flex-1">
                                        Search, Display, and Youtube performance analytics.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        Soon
                                    </div>
                                </div>
                            </MagneticCard>

                            {/* 3. TikTok Ads (Soon) */}
                            <MagneticCard tiltStrength={5}>
                                <div className="p-8 text-left flex flex-col h-full bg-slate-50 rounded-[2rem] border border-slate-200 opacity-70 cursor-not-allowed">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 opacity-60">
                                        <TikTokLogo />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-400 mb-2">TikTok Ads</h3>
                                    <p className="text-xs text-slate-400 font-medium leading-relaxed mb-6 flex-1">
                                        Creative-first insights for your TikTok campaigns.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        Soon
                                    </div>
                                </div>
                            </MagneticCard>

                            {/* 4. LinkedIn Ads (Soon) */}
                            <MagneticCard tiltStrength={5}>
                                <div className="p-8 text-left flex flex-col h-full bg-slate-50 rounded-[2rem] border border-slate-200 opacity-70 cursor-not-allowed">
                                    <div className="p-4 bg-white rounded-2xl shadow-sm w-fit mb-6 opacity-60">
                                        <LinkedInLogo />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-400 mb-2">LinkedIn Ads</h3>
                                    <p className="text-xs text-slate-400 font-medium leading-relaxed mb-6 flex-1">
                                        B2B insights and audience performance tracking.
                                    </p>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                        Soon
                                    </div>
                                </div>
                            </MagneticCard>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
