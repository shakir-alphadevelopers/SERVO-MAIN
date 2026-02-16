
import React, { useEffect, useState } from "react";
import { User, sendPasswordResetEmail, getAuth } from "firebase/auth";
import {
  PaymentRecord,
  getUserPayments,
  createBillingPortalSession,
  disconnectPlatform,
  connectPlatform,
} from '@/services/core/dbService';


import {
  CreditCard,
  Download,
  ArrowLeft,
  Loader2,
  Settings,
  Facebook,
  AlertCircle,
  LogOut,
  Copy,
  Check,
  LayoutGrid,
  Link as LinkIcon,
  Lock,
  Search,
  Video,
  BarChart3,
  Linkedin,
  X,
  Zap,
  Info,
  ChevronRight,
  ShieldAlert,
  Mail,
  User as UserIcon,
  CheckCircle2,
  FolderOpen,
  Brain,
  Palette
} from "lucide-react";

import { SubscriptionTier } from '@/types';
import { useUserProfile } from '@/hooks/useUserProfile';
import { getTierConfig } from '@/config/tiers';
import "@/styles/liquid-glass.css";
import { LearningHistory } from '../learning/LearningHistory';
import { BrandSettings } from "@/components/settings/brand/BrandSettings";

export type ProfileTab = "OVERVIEW" | "BILLING" | "INTEGRATIONS" | "SECURITY" | "LEARNING" | "BRAND";

interface UserProfileViewProps {
  user: User;
  onBack: () => void;
  onUpgrade: () => void;
  onLogout: () => void | Promise<void>;
  initialTab?: ProfileTab;
}

// --- HELPERS ---

function formatAnyDate(v: any): string | null {
  if (!v) return null;
  // Firestore Timestamp
  if (typeof v?.toDate === "function") {
    const d = v.toDate();
    if (!isNaN(d.getTime())) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  // Seconds
  if (typeof v?.seconds === "number") {
    const d = new Date(v.seconds * 1000);
    if (!isNaN(d.getTime())) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  // Date / string
  const d = new Date(v);
  if (!isNaN(d.getTime())) return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return null;
}

function statusPill(status?: string) {
  const s = String(status || "active").toLowerCase();
  if (s === "active") return { label: "Active", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" };
  if (s === "trialing") return { label: "Trialing", cls: "bg-indigo-100 text-indigo-700 border-indigo-200" };
  if (s === "past_due") return { label: "Past Due", cls: "bg-rose-100 text-rose-700 border-rose-200" };
  if (s === "canceled") return { label: "Canceled", cls: "bg-slate-100 text-slate-600 border-slate-200" };
  return { label: s.toUpperCase(), cls: "bg-slate-100 text-slate-600 border-slate-200" };
}

// --- COMPONENTS ---

const DisconnectModal: React.FC<{ isOpen: boolean; onClose: () => void; onConfirm: () => void; isProcessing: boolean }> = ({ isOpen, onClose, onConfirm, isProcessing }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="liquid-glass-premium rounded-[2rem] p-8 max-w-sm w-full shadow-2xl relative border border-white/20">
        <button onClick={onClose} disabled={isProcessing} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors"><X className="w-5 h-5" /></button>
        <div className="w-12 h-12 bg-rose-50 rounded-full flex items-center justify-center mb-4">
          <ShieldAlert className="w-6 h-6 text-rose-500" />
        </div>
        <h3 className="text-xl font-black text-slate-900 mb-2">Disconnect Meta Ads?</h3>
        <p className="text-slate-500 text-sm font-medium leading-relaxed mb-6">
          Disconnecting will stop syncing and remove Servo's access to your Meta connection. Your existing reports will remain.
        </p>

        <div className="flex gap-3">
          <button onClick={onClose} disabled={isProcessing} className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-widest transition-all">Cancel</button>
          <button onClick={onConfirm} disabled={isProcessing} className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-rose-200">
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Disconnect'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  user,
  onBack,
  onUpgrade,
  onLogout,
  initialTab = "OVERVIEW",
}) => {
  const { profile, loading: profileLoading, error: profileError, currentTier } = useUserProfile();
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Settings Logic
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Notification Toast
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  // --- DATA COMPUTATION ---

  // 1. Tier & Config
  const tierConfig = getTierConfig(currentTier); // Single Source of Truth for Limits
  const limit = profile?.creditsLimit || tierConfig.creditsLimit;
  const used = profile?.creditsUsed || 0;
  const remaining = Math.max(0, limit - used);
  const usagePct = Math.min(100, (used / limit) * 100);

  // 2. Dates & Status
  const cancelAtPeriodEnd = profile?.cancelAtPeriodEnd === true;
  const resetDateStr = formatAnyDate(profile?.billingCycleEnd);
  const statusBadge = statusPill(profile?.status);

  // 3. Subscription Messaging
  const subscriptionText = cancelAtPeriodEnd
    ? `Access until ${resetDateStr || 'end of period'}`
    : `Renews on ${resetDateStr || '...'}`;

  const isPastDue = profile?.status === 'past_due';

  // 4. Integrations Status
  const isMetaConnected = profile?.connectedPlatforms?.includes('facebook') || profile?.connectedPlatforms?.includes('Meta');

  // 5. Auth Providers
  const isEmailAuth = user.providerData.some(p => p.providerId === 'password');

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const loadPayments = async () => {
      try {
        const payData = await getUserPayments(user.uid);
        setPayments(payData);
      } finally {
        setPaymentsLoading(false);
      }
    };
    loadPayments();
  }, [user.uid]);

  // Toast Auto-dismiss
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const openBillingPortal = async () => {
    setPortalError(null);
    setPortalLoading(true);
    try {
      const token = await user.getIdToken();
      const url = await createBillingPortalSession(user.uid, token);
      window.location.href = url;
    } catch (e: any) {
      console.error("Portal Error:", e);
      setPortalError(e?.message || "Could not open billing portal.");
      setPortalLoading(false);
    }
  };

  const copyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch { }
  };

  const handleDisconnectMeta = async () => {
    setDisconnecting(true);
    try {
      // Use backend to securely delete token from Secret Manager
      const { disconnectMetaAccount } = await import('@/services/integrations/metaBackendClient');
      await disconnectMetaAccount();
      setNotification({ type: 'success', message: 'Meta Ads disconnected successfully.' });
      setShowDisconnectModal(false);
    } catch (e) {
      console.error("Disconnect failed", e);
      setNotification({ type: 'error', message: 'Failed to disconnect. Please try again.' });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleConnectMeta = async () => {
    setConnecting(true);
    try {
      // Use backend OAuth flow (secure - tokens stay on server)
      const { connectMetaAccount } = await import('@/services/integrations/metaBackendClient');
      await connectMetaAccount();
      // User will be redirected to Meta OAuth, then back to /profile?meta=connected
    } catch (err: any) {
      console.error("Connect failed", err);
      setNotification({ type: 'error', message: typeof err === 'string' ? err : 'Failed to connect Meta Ads.' });
      setConnecting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!user.email) return;
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(getAuth(), user.email);
      setNotification({ type: 'success', message: `Reset link sent to ${user.email}` });
    } catch (e) {
      console.error("Password reset failed", e);
      setNotification({ type: 'error', message: 'Failed to send reset email. Please try again.' });
    } finally {
      setResetLoading(false);
    }
  };

  if (profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="liquid-glass-premium p-8 rounded-[2rem] border border-white/20 shadow-xl max-w-md w-full text-center">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h3 className="text-lg font-black text-slate-900 mb-2">Profile Load Error</h3>
          <p className="text-slate-500 text-sm mb-6">{profileError}</p>
          <button onClick={() => window.location.reload()} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all">
            Reload Application
          </button>
        </div>
      </div>
    );
  }

  // --- RENDER ---

  const NavItem = ({ id, icon: Icon, label }: { id: ProfileTab; icon: any; label: string }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full text-left px-5 py-3.5 rounded-xl text-xs font-bold transition-all flex items-center gap-3 ${activeTab === id
        ? "bg-slate-900 text-white shadow-lg shadow-slate-200"
        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        }`}
    >
      <Icon className={`w-4 h-4 ${activeTab === id ? "text-indigo-400" : "text-slate-400"}`} />
      {label}
    </button>
  );

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-12 animate-in fade-in duration-500 font-sans relative">
      {notification && (
        <div className={`fixed top-6 right-6 z-[150] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-4 fade-in duration-300 ${notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
          {notification.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="font-bold text-sm">{notification.message}</span>
        </div>
      )}

      <DisconnectModal
        isOpen={showDisconnectModal}
        onClose={() => setShowDisconnectModal(false)}
        onConfirm={handleDisconnectMeta}
        isProcessing={disconnecting}
      />

      {/* Top Nav */}
      <div className="flex items-center justify-between mb-8">
        <button onClick={onBack} className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-xs hover:text-slate-600 transition-colors group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to Dashboard
        </button>
        <div className="flex items-center gap-3">
          <div className="px-3 py-1 bg-indigo-50 border border-indigo-100 rounded-lg text-[10px] font-black uppercase text-indigo-600 tracking-widest">
            {tierConfig.name} Plan
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* SIDEBAR */}
        <div className="lg:col-span-3 space-y-6">
          <div className="liquid-glass-premium p-6 rounded-[2rem] border border-white/20 shadow-sm text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-20 bg-slate-50 border-b border-slate-100" />
            <div className="relative z-10">
              <div className="w-20 h-20 bg-indigo-600 rounded-2xl mx-auto flex items-center justify-center mb-4 text-2xl font-black text-white shadow-xl shadow-indigo-200 border-4 border-white">
                {user.displayName ? user.displayName[0].toUpperCase() : user.email?.[0].toUpperCase()}
              </div>
              <h3 className="font-bold text-slate-900 truncate px-2">{user.displayName || "Servo User"}</h3>
              <p className="text-xs text-slate-400 truncate px-2 font-medium mb-4">{user.email}</p>
              <button onClick={copyUid} className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all">
                {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                {copied ? "ID Copied" : "Copy UID"}
              </button>
            </div>
          </div>

          <nav className="space-y-1">
            <NavItem id="OVERVIEW" icon={LayoutGrid} label="Account Overview" />
            <NavItem id="BILLING" icon={CreditCard} label="Billing & Plans" />
            <NavItem id="BRAND" icon={Palette} label="Brand Assets" />
            <NavItem id="INTEGRATIONS" icon={LinkIcon} label="Integrations" />
            <NavItem id="LEARNING" icon={Brain} label="AI Memory" />
            <NavItem id="SECURITY" icon={Lock} label="Security & Login" />
          </nav>
        </div>

        {/* MAIN CONTENT */}
        <div className="lg:col-span-9 space-y-6">

          {/* --- TAB 1: OVERVIEW --- */}
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">

              {/* ALERTS */}
              {isPastDue && (
                <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-center justify-between text-rose-700 text-sm font-bold">
                  <span className="flex items-center gap-2"><AlertCircle className="w-5 h-5" /> Payment issue - update payment method.</span>
                  <button onClick={() => setActiveTab('BILLING')} className="px-4 py-2 bg-rose-200 hover:bg-rose-300 rounded-xl text-xs uppercase tracking-widest">Fix Payment</button>
                </div>
              )}
              {cancelAtPeriodEnd && (
                <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex items-center justify-between text-amber-700 text-sm font-bold">
                  <span className="flex items-center gap-2"><Info className="w-5 h-5" /> Your plan is set to cancel at the end of the period.</span>
                  <button onClick={() => setActiveTab('BILLING')} className="px-4 py-2 bg-amber-200 hover:bg-amber-300 rounded-xl text-xs uppercase tracking-widest">Manage</button>
                </div>
              )}

              {/* SUBSCRIPTION CARD */}
              <div className="liquid-glass-premium p-8 rounded-[2.5rem] border border-white/20 shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-start mb-8 relative z-10">
                  <div>
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Current Subscription</div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-3xl font-black text-slate-900">{tierConfig.name}</h2>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="group relative flex justify-end">
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center justify-end gap-1 cursor-help">
                        {cancelAtPeriodEnd ? 'Access Ends' : 'Next Renewal'}
                        <Info className="w-3 h-3 text-slate-300" />
                      </div>
                      {/* Tooltip */}
                      <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-48 p-3 bg-slate-900 text-white text-[10px] font-medium rounded-xl shadow-xl z-20 pointer-events-none">
                        Your subscription renews on this date and your monthly analysis quota resets.
                      </div>
                    </div>
                    <div className={`text-sm font-bold ${cancelAtPeriodEnd ? 'text-amber-600' : 'text-indigo-600'}`}>
                      {resetDateStr || 'N/A'}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 mb-8 relative z-10">
                  <div className="flex justify-between items-end mb-3">
                    <div>
                      <span className="text-2xl font-black text-slate-900">{used}</span>
                      <span className="text-sm font-bold text-slate-400"> / {limit} analyses</span>
                    </div>
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{remaining} Remaining</span>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-full overflow-hidden w-full">
                    <div className="h-full bg-indigo-600 transition-all duration-1000 ease-out" style={{ width: `${usagePct}%` }} />
                  </div>

                  {/* ✅ NEW: Dual usage breakdown */}
                  {(profile?.workspaceCreditsUsed !== undefined && profile.workspaceCreditsUsed > 0) && (
                    <div className="flex gap-6 mt-4 pt-4 border-t border-slate-100/50">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Your Spend</div>
                        <div className="text-lg font-black text-slate-900 leading-none">{profile.personalCreditsUsed ?? 0}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Workspace Total</div>
                        <div className="text-lg font-black text-slate-900 leading-none">{profile.workspaceCreditsUsed ?? 0}</div>
                      </div>
                    </div>
                  )}

                </div>

                <div className="flex gap-4 relative z-10">
                  <button onClick={openBillingPortal} disabled={portalLoading} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-indigo-600 transition-all shadow-lg flex items-center gap-2">
                    {portalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                    Manage Billing
                  </button>
                  <button onClick={onUpgrade} className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase tracking-widest hover:border-indigo-300 hover:text-indigo-600 transition-all">
                    View Plans
                  </button>
                </div>
              </div>

              {/* LIBRARY & CONNECTED PLATFORMS GRID */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Saved Reports (Library) Link */}
                <button
                  onClick={() => {
                    window.location.hash = ''; // Simple reset
                    onBack(); // Return to dashboard, assuming Library access there
                  }}
                  className="liquid-glass-premium p-6 rounded-[2.5rem] border border-white/20 shadow-sm flex items-center justify-between hover:border-indigo-200 hover:shadow-md transition-all group text-left hover-lift"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-slate-50 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                      <FolderOpen className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">Library</div>
                      <div className="text-xs text-slate-400 font-medium">Saved reports & exports</div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </button>

                {/* Connected Platform (Meta) */}
                <button
                  onClick={() => setActiveTab('INTEGRATIONS')}
                  className="liquid-glass-premium p-6 rounded-[2.5rem] border border-white/20 shadow-sm flex items-center justify-between hover:border-indigo-200 hover:shadow-md transition-all group text-left hover-lift"
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl text-white shadow-lg transition-colors ${isMetaConnected ? 'bg-blue-600 shadow-blue-200' : 'bg-slate-200 shadow-slate-100'}`}>
                      <Facebook className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">Meta Ads</div>
                      <div className={`text-xs font-bold ${isMetaConnected ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {isMetaConnected ? 'Connected' : 'Not Connected'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </button>
              </div>
            </div>
          )}

          {/* --- TAB 2: BILLING & PLANS --- */}
          {activeTab === 'BILLING' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
              <div className="bg-slate-900 rounded-[2.5rem] p-10 text-white relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 p-10 opacity-10">
                  <CreditCard className="w-40 h-40" />
                </div>
                <div className="relative z-10">
                  <h2 className="text-3xl font-black mb-4">Billing Portal</h2>
                  <p className="text-slate-400 font-medium max-w-lg mb-8 leading-relaxed">
                    Manage your subscription, payment methods, and download invoices directly via Stripe's secure portal.
                  </p>
                  <div className="flex items-center gap-6">
                    <button onClick={openBillingPortal} disabled={portalLoading} className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all shadow-lg flex items-center gap-2">
                      {portalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings className="w-4 h-4" />}
                      Open Stripe Portal
                    </button>
                    <div className="text-xs font-bold text-slate-500">
                      {subscriptionText}
                    </div>
                  </div>
                </div>
              </div>

              <div className="liquid-glass-premium rounded-[2.5rem] border border-white/20 shadow-sm overflow-hidden">
                <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <h3 className="text-lg font-black text-slate-900">Invoice History</h3>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Secure • PDF</span>
                </div>

                {paymentsLoading ? (
                  <div className="p-20 flex justify-center"><Loader2 className="w-8 h-8 text-indigo-500 animate-spin" /></div>
                ) : payments.length === 0 ? (
                  <div className="p-20 text-center">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CreditCard className="w-8 h-8 text-slate-300" />
                    </div>
                    <p className="text-slate-500 font-bold text-sm">No invoices found yet.</p>
                    <p className="text-xs text-slate-400 mt-2">Invoices appear here after your first payment.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {payments.map((pay) => (
                      <div key={pay.id} className="p-6 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className={`p-2 rounded-lg ${pay.status === 'paid' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                            <Check className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-900">{pay.description || 'Subscription'}</div>
                            <div className="text-xs text-slate-500 font-mono">{new Date(pay.date.seconds * 1000).toLocaleDateString()}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-6">
                          <span className="text-sm font-black text-slate-900">{pay.currency.toUpperCase()} {pay.amount.toFixed(2)}</span>
                          <a href={pay.invoiceUrl} target="_blank" rel="noopener noreferrer" className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                            <Download className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- TAB 3: INTEGRATIONS --- */}
          {activeTab === 'INTEGRATIONS' && (
            <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
              <div className="liquid-glass-premium rounded-[2.5rem] border border-white/20 shadow-sm p-8">
                <h3 className="text-lg font-black text-slate-900 mb-6">Active Connections</h3>
                {/* Meta Ads Card */}
                <div className={`rounded-[2rem] p-6 border flex flex-col md:flex-row md:items-center justify-between gap-6 transition-all ${isMetaConnected ? 'bg-slate-50 border-slate-100' : 'bg-white border-slate-200 opacity-80'}`}>
                  <div className="flex items-center gap-5">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg ${isMetaConnected ? 'bg-[#1877F2] shadow-blue-200' : 'bg-slate-300'}`}>
                      <Facebook className="w-8 h-8" />
                    </div>
                    <div>
                      <h4 className="text-lg font-black text-slate-900">Meta Ads</h4>
                      <div className="flex items-center gap-2 mt-1">
                        {isMetaConnected ? (
                          <>
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest">Connected</span>
                          </>
                        ) : (
                          <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Not Connected</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isMetaConnected ? (
                    <button
                      onClick={() => setShowDisconnectModal(true)}
                      disabled={disconnecting}
                      className="px-6 py-3 bg-white border border-slate-200 text-slate-500 font-bold rounded-xl text-xs uppercase tracking-widest hover:text-rose-500 hover:border-rose-200 hover:bg-rose-50 transition-all flex items-center gap-2"
                    >
                      {disconnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Disconnect'}
                    </button>
                  ) : (
                    <button
                      onClick={handleConnectMeta}
                      disabled={connecting}
                      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all shadow-lg shadow-blue-200 flex items-center gap-2"
                    >
                      {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Facebook className="w-4 h-4" />}
                      {connecting ? 'Connecting...' : 'Connect Meta Ads'}
                    </button>
                  )}
                </div>
              </div>

              <div className="liquid-glass-premium rounded-[2.5rem] border border-white/20 shadow-sm p-8">
                <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-500" /> Coming Soon
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { name: 'Google Ads', icon: Search, color: 'text-blue-500', bg: 'bg-blue-50' },
                    { name: 'TikTok Ads', icon: Video, color: 'text-pink-500', bg: 'bg-pink-50' },
                    { name: 'LinkedIn Ads', icon: Linkedin, color: 'text-sky-600', bg: 'bg-sky-50' },
                    { name: 'GA4 Analytics', icon: BarChart3, color: 'text-orange-500', bg: 'bg-orange-50' },
                  ].map((item) => (
                    <div key={item.name} className="p-5 border border-slate-100 rounded-2xl flex items-center justify-between opacity-60 grayscale hover:grayscale-0 hover:opacity-100 transition-all group cursor-not-allowed">
                      <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl ${item.bg} ${item.color}`}>
                          <item.icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                          <div className="text-[10px] font-bold text-slate-400">Sync Performance</div>
                        </div>
                      </div>
                      <span className="text-[9px] font-black uppercase tracking-widest bg-slate-100 text-slate-500 px-2 py-1 rounded">Soon</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* --- TAB 4: SECURITY --- */}
          {activeTab === 'SECURITY' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
              <div className="liquid-glass-premium rounded-[2.5rem] border border-white/20 shadow-sm p-8">
                <h3 className="text-lg font-black text-slate-900 mb-6">Login Methods</h3>

                <div className="space-y-4 mb-8">
                  {user.providerData.map((p) => (
                    <div key={p.providerId} className="flex items-center justify-between p-4 border border-slate-100 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-50 rounded-lg text-slate-600">
                          {p.providerId.includes('google') ? <Search className="w-4 h-4" /> : p.providerId.includes('facebook') ? <Facebook className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        </div>
                        <span className="text-sm font-bold text-slate-700 capitalize">{p.providerId.replace('.com', '')}</span>
                      </div>
                      <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-lg">Active</span>
                    </div>
                  ))}
                </div>

                {/* PASSWORD RESET SECTION */}
                <div className="border-t border-slate-100 pt-8">
                  <h4 className="text-sm font-black text-slate-900 mb-4">Password Management</h4>
                  {isEmailAuth ? (
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-bold text-slate-700 mb-1">Reset Password</p>
                          <p className="text-xs text-slate-400">Receive a secure link to your email to update your password.</p>
                        </div>
                        <button onClick={handlePasswordReset} disabled={resetLoading} className="px-5 py-2.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl text-xs uppercase tracking-widest hover:border-indigo-200 hover:text-indigo-600 transition-all flex items-center gap-2 shadow-sm">
                          {resetLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mail className="w-3 h-3" />}
                          Send Reset Link
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100 flex gap-4 items-start">
                      <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                      <p className="text-sm font-medium text-indigo-900 leading-relaxed">
                        You are signed in via a social provider (Google/Facebook). Please manage your password and security settings directly through their respective platforms.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="liquid-glass-premium rounded-[2.5rem] border border-white/20 shadow-sm p-8 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900">Session Control</h3>
                  <p className="text-xs text-slate-400 mt-1 font-bold">UID: {user.uid}</p>
                </div>
                <button onClick={onLogout as any} className="px-6 py-3 bg-rose-50 hover:bg-rose-100 text-rose-600 font-black rounded-xl text-xs uppercase tracking-widest transition-all flex items-center gap-2">
                  <LogOut className="w-4 h-4" /> Log Out
                </button>
              </div>
            </div>
          )}

          {/* --- TAB 5: BRAND ASSETS --- */}
          {activeTab === 'BRAND' && (
            <div className="space-y-6 animate-in slide-in-from-right-4 duration-500">
              <BrandSettings />
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
