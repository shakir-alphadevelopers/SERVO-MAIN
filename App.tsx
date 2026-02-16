import React, { useState, useEffect, useCallback } from "react";
import { AppMode, AnalysisLanguage, Dataset, AdPilotJson, SubscriptionTier, LibraryItem, AuditResult } from "@/types";
import { MetaAnalysisDashboard } from "@/components/features/meta/MetaAnalysisDashboard";
import { CsvDashboard } from "@/components/features/analysis/CsvDashboard";
import { StrategyArchitect } from "@/components/features/simulation/StrategyArchitect";
import { CreativeStudio } from "@/components/features/creative/CreativeStudio";
import { CampaignBuilder } from "@/components/features/campaign/CampaignBuilder";
import { AuthView } from "@/components/pages/AuthView";
import { HistoryView } from "@/components/features/library/HistoryView";
import { LibraryView } from "@/components/features/library/LibraryView";
import { SetDetailView } from "@/components/creatives/gallery/set-detail/SetDetailView";
import { AnalysisView } from "@/components/features/analysis/AuditAnalysisDashboard";
import { PerformanceIntelligenceView } from "@/components/features/analysis/PerformanceIntelligenceView";
import { PIResultsDashboard } from "@/components/features/analysis/components/PIResultsDashboard";
import { UserProfileView } from "@/components/features/user/UserProfileView";
import { PricingView } from "@/components/pages/PricingView";
import { DashboardHome } from "@/components/pages/DashboardHome";
import { AdminDashboard } from "@/pages/AdminDashboard";
import { AdminBetaView } from "@/components/pages/AdminBetaView";
import { analytics } from "@/utils/analytics";
import { LandingPage } from "@/components/pages/LandingPage";
import { LegalPages } from "@/components/pages/LegalPages";
import { auth } from "@/services/core/firebase";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { useUserProfile } from "@/hooks/useUserProfile";
import { LearningHistory } from "@/components/features/learning/LearningHistory";
import {
  SavedReport,
  createUserProfile,
  getUserHistory,
} from "@/services/core/dbService";
import { Loader2 } from "lucide-react";
import { TestDNAView } from "@/components/pages/TestDNAView";
import StorageTestPage from "@/pages/StorageTest";
import CampaignAnalyticsPage from "@/pages/CampaignAnalytics/CampaignAnalyticsPage";
import AIInsightsPage from "@/pages/AIInsightsPage/AIInsightsPage";
import CampaignListPage from "@/pages/CampaignListPage";
import CampaignDetailPage from "@/pages/CampaignDetailPage";
import ABTestListPage from "@/pages/ABTestListPage";

const APP_VERSION = "v2.4.1-MetaOAuthFix";

type ProfileTab = "OVERVIEW" | "BILLING";

const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [userHistory, setUserHistory] = useState<SavedReport[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [mode, setMode] = useState<AppMode>(AppMode.LANDING);
  const [language, setLanguage] = useState<AnalysisLanguage>("ENG");

  // Auth modal
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Saved report state
  const [loadedAnalysis, setLoadedAnalysis] = useState<{ data: AdPilotJson | AuditResult; name: string } | null>(
    null
  );

  // ✅ NEW: Track if we need to open Meta dashboard after auth
  const [pendingMetaRedirect, setPendingMetaRedirect] = useState(false);

  // Profile tabs
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileTab>("OVERVIEW");

  // Creative Studio tabs
  const [creativeInitialTab, setCreativeInitialTab] = useState<'audit' | 'upload' | 'gallery'>("audit");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

  const openCreativeStudio = (tab: 'audit' | 'upload' | 'gallery' = 'audit') => {
    setCreativeInitialTab(tab);
    setMode(AppMode.CREATIVE_STUDIO);
  };

  // --- PROFILE DATA (Unified Hook) ---
  const { profile: userProfile, loading: profileLoading } = useUserProfile();

  // -----------------------------
  // NAV HELPERS
  // -----------------------------
  const openPricing = useCallback(() => {
    setMode(AppMode.PRICING);
  }, []);

  const openProfile = useCallback((tab: ProfileTab = "OVERVIEW") => {
    setProfileInitialTab(tab);
    setMode(AppMode.PROFILE);
  }, []);

  const openDashboard = useCallback(() => {
    setMode(AppMode.DASHBOARD_HOME);
  }, []);

  // ✅ NEW: Check for Meta OAuth callback params on mount and after auth
  useEffect(() => {
    const checkUrlRouting = () => {
      const path = window.location.pathname;

      // Legal Pages Routing
      if (path === '/privacy-policy') {
        setMode(AppMode.PRIVACY);
        return true;
      }
      if (path === '/terms') {
        setMode(AppMode.TERMS);
        return true;
      }
      if (path === '/support') {
        setMode(AppMode.SUPPORT);
        return true;
      }

      // Meta OAuth Check
      const urlParams = new URLSearchParams(window.location.search);
      const metaStatus = urlParams.get('meta');

      if (metaStatus) {
        console.log('🔗 Detected Meta OAuth callback:', { metaStatus, path: window.location.pathname });

        // Clear URL params but keep them accessible for MetaAnalysisDashboard
        // We'll use sessionStorage to pass the status
        if (metaStatus === 'connected') {
          const accountName = urlParams.get('account');
          sessionStorage.setItem('meta_oauth_status', 'connected');
          if (accountName) {
            sessionStorage.setItem('meta_oauth_account', accountName);
          }
          console.log('✅ Meta OAuth successful, will redirect to Meta dashboard');
          return true;
        } else if (metaStatus === 'error') {
          const reason = urlParams.get('reason');
          sessionStorage.setItem('meta_oauth_status', 'error');
          sessionStorage.setItem('meta_oauth_reason', reason || 'unknown');
          console.log('❌ Meta OAuth failed:', reason);
          return true;
        }
      }
      return false;
    };

    const hasSpecificRoute = checkUrlRouting();
    if (hasSpecificRoute) {
      if (window.location.search.includes('meta=')) {
        setPendingMetaRedirect(true);
        // Clear URL params only for Meta flow to clean up
        window.history.replaceState({}, '', window.location.pathname);
      }
      // For legal pages, we KEEP the URL in the address bar so it looks like a real page
    }
  }, []);

  // ✅ Handle pending Meta redirect after user is authenticated
  useEffect(() => {
    if (pendingMetaRedirect && user && !authLoading && !profileLoading) {
      console.log('🚀 Processing pending Meta redirect...');

      // Check if user has Pro tier (required for Meta)
      const tier = userProfile?.tier || SubscriptionTier.FREE;

      if (tier === SubscriptionTier.FREE) {
        console.log('⚠️ User is Free tier, redirecting to pricing');
        // Clear session storage
        sessionStorage.removeItem('meta_oauth_status');
        sessionStorage.removeItem('meta_oauth_account');
        sessionStorage.removeItem('meta_oauth_reason');
        setPendingMetaRedirect(false);
        openPricing();
        return;
      }

      // Redirect to Meta dashboard
      console.log('✅ Redirecting to Meta Analysis Dashboard');
      setPendingMetaRedirect(false);
      setMode(AppMode.META_SELECT);
    }
  }, [pendingMetaRedirect, user, authLoading, profileLoading, userProfile, openPricing]);

  useEffect(() => {
    const safetyTimeout = setTimeout(() => {
      if (authLoading) {
        console.warn("Auth check timed out (gracefully).");
      }
    }, 3000);

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      clearTimeout(safetyTimeout);
      setUser(currentUser);

      if (currentUser) {
        setIsGuest(false);
        setShowAuthModal(false);

        try {
          await createUserProfile(currentUser);
          const history = await getUserHistory(currentUser.uid);
          setUserHistory(history);

          // ✅ MODIFIED: Don't override mode if we have a pending Meta redirect
          if (!pendingMetaRedirect) {
            setMode(AppMode.DASHBOARD_HOME);
          }
        } catch (e: any) {
          console.error("Failed to load user initial data", e);
          if (!pendingMetaRedirect) {
            setMode(AppMode.DASHBOARD_HOME);
          }
        }
      } else {
        if (mode !== AppMode.PRIVACY && mode !== AppMode.TERMS && mode !== AppMode.SUPPORT) {
          // Double check current URL before forcing landing
          const path = window.location.pathname;
          if (path !== '/privacy-policy' && path !== '/terms' && path !== '/support') {
            setMode(AppMode.LANDING);
          }
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribe();
      clearTimeout(safetyTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    if (user) {
      await signOut(auth);
    }
    setIsGuest(false);
    setMode(AppMode.LANDING);
  };

  const handleSelectReport = (data: AdPilotJson | AuditResult, name: string) => {
    setLoadedAnalysis({ data, name });
    setMode(AppMode.SAVED_ANALYSIS);
  };

  const handleSelectLibraryItem = (item: LibraryItem) => {
    if (item.type === 'BANNER_COLLECTION') {
      setLoadedAnalysis({ data: {} as any, name: item.id });
      setMode(AppMode.SET_DETAIL);
      return;
    }

    if (item.data) {
      setLoadedAnalysis({ data: item.data, name: item.title });
      setMode(AppMode.SAVED_ANALYSIS);
    }
  };

  // --- PLAN GATING LOGIC ---
  const handleFeatureAccess = (targetMode: AppMode) => {
    if (!user && !isGuest) return;

    const tier = userProfile?.tier || SubscriptionTier.FREE;

    if (targetMode === AppMode.META_SELECT) {
      if (tier === SubscriptionTier.FREE) {
        openPricing();
        return;
      }
    }

    if (targetMode === AppMode.CAMPAIGN_BUILDER) {
      if (tier === SubscriptionTier.FREE) {
        openPricing();
        return;
      }
    }

    setMode(targetMode);
  };

  if (authLoading || (user && profileLoading)) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

  // --- SHOW AUTH VIEW ---
  if (
    showAuthModal ||
    (!user &&
      !isGuest &&
      mode !== AppMode.LANDING &&
      mode !== AppMode.PRIVACY &&
      mode !== AppMode.TERMS &&
      mode !== AppMode.SUPPORT)
  ) {
    return (
      <AuthView
        onGuestLogin={() => {
          setIsGuest(true);
          setShowAuthModal(false);
          setMode(AppMode.DASHBOARD_HOME);
        }}
        onBack={() => {
          setShowAuthModal(false);
          setMode(AppMode.LANDING);
        }}
      />
    );
  }

  // --- RENDER LANDING PAGE ---
  if (!user && !isGuest && mode === AppMode.LANDING) {
    return (
      <LandingPage
        onLogin={() => setShowAuthModal(true)}
        onGetStarted={() => setShowAuthModal(true)}
        onNavigate={setMode}
      />
    );
  }

  // --- LEGAL & SUPPORT PAGES ---
  if (mode === AppMode.PRIVACY || mode === AppMode.TERMS || mode === AppMode.SUPPORT) {
    return (
      <LegalPages
        mode={mode}
        onBack={() => {
          if (user || isGuest) setMode(AppMode.DASHBOARD_HOME);
          else setMode(AppMode.LANDING);
        }}
      />
    );
  }

  // --- INTERNAL APP ROUTING ---

  if (mode === AppMode.PRICING) {
    return (
      <PricingView
        currentTier={userProfile?.tier || SubscriptionTier.FREE}
        onBack={openDashboard}
      />
    );
  }

  if (mode === AppMode.DASHBOARD_HOME) {
    const effectiveProfile =
      userProfile || ({
        uid: user ? user.uid : "guest",
        email: user ? user.email || "User" : "Guest User",
        tier: SubscriptionTier.FREE,
        creditsUsed: 0,
        creditsLimit: 10,
        connectedPlatforms: [],
        status: "active",
        createdAt: 0,
        lastLogin: 0,
      } as any);

    return (
      <DashboardHome
        profile={effectiveProfile}
        history={userHistory}
        onNavigate={handleFeatureAccess}
        onLogout={handleLogout}
        onOpenProfile={() => openProfile("OVERVIEW")}
        onOpenBilling={() => openProfile("BILLING")}
        onOpenPricing={openPricing}
        onSelectReport={(report) => handleSelectReport(report.data, report.datasetName)}
      />
    );
  }

  if (mode === AppMode.META_SELECT) {
    return (
      <MetaAnalysisDashboard
        language={language}
        onLanguageChange={setLanguage}
        onBack={openDashboard}
      />
    );
  }

  if (mode === AppMode.UPLOAD) {
    return (
      <CsvDashboard
        language={language}
        onLanguageChange={setLanguage}
        onBack={openDashboard}
      />
    );
  }

  if (mode === AppMode.GENERATE) {
    return <StrategyArchitect language={language} onBack={openDashboard} />;
  }

  if (mode === AppMode.CAMPAIGN_BUILDER) {
    return <CampaignBuilder language={language} onBack={openDashboard} />;
  }

  if (mode === AppMode.CREATIVE_STUDIO) {
    return (
      <div className="max-w-[1500px] mx-auto px-4 py-12">
        <CreativeStudio
          language={language}
          initialTab={creativeInitialTab}
          context={{
            product: "New Product Offering",
            audience: "General Consumer Audience",
            offer: "Limited Time Discount Offer",
          }}
          onBack={openDashboard}
        />
      </div>
    );
  }

  if (mode === AppMode.HISTORY) {
    return <HistoryView onSelectReport={handleSelectReport} onBack={openDashboard} />;
  }

  if (mode === AppMode.LIBRARY) {
    return (
      <LibraryView
        onBack={openDashboard}
        onSelectItem={handleSelectLibraryItem}
        onOpenCreativeStudio={openCreativeStudio}
      />
    );
  }

  if (mode === AppMode.PERFORMANCE_INTELLIGENCE) {
    return (
      <PerformanceIntelligenceView
        onBack={openDashboard}
        userProfile={userProfile}
      />
    );
  }

  if (mode === AppMode.PROFILE && user) {
    return (
      <UserProfileView
        user={user}
        onBack={openDashboard}
        onUpgrade={openPricing}
        onLogout={handleLogout}
        initialTab={profileInitialTab}
      />
    );
  }

  if (mode === AppMode.ADMIN) {
    return <AdminDashboard />;
  }

  if (mode === AppMode.ADMIN_BETA) {
    return <AdminBetaView onBack={openDashboard} />;
  }

  if (mode === AppMode.LEARNING_HISTORY) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="mb-6">
          <button
            onClick={openDashboard}
            className="text-slate-500 hover:text-slate-800 text-sm font-medium transition-colors"
          >
            ← Back to Dashboard
          </button>
        </div>
        <LearningHistory />
      </div>
    );
  }

  if (mode === AppMode.STORAGE_TEST) {
    return <StorageTestPage />;
  }

  if (mode === AppMode.CAMPAIGN_ANALYTICS) {
    return <CampaignAnalyticsPage />;
  }

  if (mode === 'TEST_DNA' as AppMode) {
    return (
      <TestDNAView
        onNavigate={(newMode) => setMode(newMode as AppMode)}
      />
    );
  }

  if (mode === AppMode.SAVED_ANALYSIS && loadedAnalysis) {
    const isAuditResult = (loadedAnalysis.data as any).findings !== undefined;

    if (isAuditResult) {
      return (
        <div className="min-h-screen bg-slate-950 px-4 py-8">
          <div className="max-w-7xl mx-auto mb-6">
            <button
              onClick={() => setMode(AppMode.LIBRARY)}
              className="flex items-center gap-2 text-slate-400 font-bold text-xs uppercase hover:text-white transition-colors"
            >
              BACK TO LIBRARY
            </button>
          </div>
          <PIResultsDashboard
            result={loadedAnalysis.data as AuditResult}
            onOpenDeepDive={() => {
              alert("Deep dive chat is available for live sessions only.");
            }}
          />
        </div>
      );
    }

    return (
      <div className="max-w-[1500px] mx-auto px-4 py-12">
        <div className="flex justify-between items-center mb-10">
          <button
            onClick={() => setMode(AppMode.LIBRARY)}
            className="flex items-center gap-2 text-slate-400 font-black text-xs uppercase hover:text-slate-900 tracking-widest transition-colors"
          >
            Back to Library
          </button>
          <div className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest">
            Historical Record
          </div>
        </div>
        <AnalysisView
          data={loadedAnalysis.data as any}
          isLoading={false}
        />
      </div>
    );
  }

  if (mode === AppMode.SET_DETAIL && loadedAnalysis?.name) {
    return (
      <SetDetailView
        setId={loadedAnalysis.name}
        onBack={() => setMode(AppMode.LIBRARY)}
      />
    );
  }

  if (mode === AppMode.AI_INSIGHTS) {
    return <AIInsightsPage />;
  }

  if (mode === AppMode.CAMPAIGNS) {
    return (
      <CampaignListPage
        onSelectCampaign={(id) => {
          setSelectedCampaignId(id);
          setMode(AppMode.CAMPAIGN_DETAIL);
        }}
      />
    );
  }

  if (mode === AppMode.CAMPAIGN_DETAIL && selectedCampaignId) {
    return (
      <CampaignDetailPage
        campaignId={selectedCampaignId}
        onBack={() => setMode(AppMode.CAMPAIGNS)}
      />
    );
  }

  if (mode === AppMode.AB_TESTS) {
    return <ABTestListPage />;
  }

  return <div>Loading...</div>;
};

export default App;