import { useEffect, useMemo, useRef, useState } from "react";
import { doc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { httpsCallable } from "firebase/functions";

import { db, auth, functions } from '@/services/core/firebase';
import { SubscriptionTier } from '@/types';
import { normalizeTier } from '@/config/tiers';

export type UserProfile = {
  uid: string;
  email: string;
  displayName?: string;

  tier: SubscriptionTier;
  status: "active" | "canceled" | "past_due" | "trialing";

  creditsUsed: number;
  creditsLimit: number;

  personalCreditsUsed?: number;
  workspaceCreditsUsed?: number;

  connectedPlatforms?: string[];
  billingCycleEnd?: any;
  cancelAtPeriodEnd?: boolean;

  // ✅ new (optional) fields (will appear after ensureWorkspace runs)
  defaultWorkspaceId?: string;
  activeWorkspaceId?: string;

  // ✅ NEW: Beta Flag
  isBetaUser?: boolean;
};

type UseUserProfileResult = {
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  currentTier: SubscriptionTier;
};

async function ensureUserDocExists(
  uid: string,
  email?: string | null,
  displayName?: string | null
) {
  const ref = doc(db, "users", uid);

  // Create with merge=true so it won't overwrite existing fields
  try {
    await setDoc(
      ref,
      {
        uid,
        email: email ?? "",
        displayName: displayName ?? "",
        tier: "free",
        status: "active",
        creditsUsed: 0,
        creditsLimit: 10,
        connectedPlatforms: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (e) {
    console.warn("ensureUserDocExists failed (likely permission):", e);
  }
}

export function useUserProfile(): UseUserProfileResult {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // ✅ so we call ensureWorkspace only once per uid login
  const ensuredWorkspaceForUidRef = useRef<string | null>(null);

  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      // Clean up previous snapshot listener if it exists
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      if (!user) {
        setProfile(null);
        setLoading(false);
        setError(null);
        ensuredWorkspaceForUidRef.current = null; // reset on logout
        return;
      }

      setLoading(true);
      setError(null);

      // ✅ Safety timeout to prevent infinite loading (increased to 20s for workspace initialization)
      const loadingTimeout = setTimeout(() => {
        console.warn('⚠️ Profile loading timeout check after 20s');
        // Check CURRENT loading state, not closure state
        setLoading((currentLoading) => {
          if (currentLoading) {
            console.error('🚨 Profile still loading after 20s - forcing completion');
            // Check CURRENT profile state
            setProfile((currentProfile) => {
              if (!currentProfile) {
                setError('Profile loading timed out. Please refresh the page.');
              }
              return currentProfile;
            });
            return false;
          }
          return currentLoading;
        });
      }, 20000);  // Increased from 10000 to 20000

      // ✅ Call ensureWorkspace once per login with retry logic
      if (ensuredWorkspaceForUidRef.current !== user.uid) {
        ensuredWorkspaceForUidRef.current = user.uid;

        const ensureWorkspace = httpsCallable(functions, "ensureWorkspace");

        // Wait for user to be fully authenticated, then call with retry
        const callEnsureWorkspace = async (retries = 3) => {
          for (let i = 0; i < retries; i++) {
            try {
              // Wait a bit to ensure user is fully authenticated
              if (i > 0) await new Promise(resolve => setTimeout(resolve, 1000 * i));

              const res = await ensureWorkspace({});
              console.log("✅ Workspace ensured:", (res?.data as any)?.workspaceId);
              return; // Success, exit
            } catch (err: any) {
              console.error(`❌ ensureWorkspace attempt ${i + 1} failed:`, err);
              if (i === retries - 1) {
                // Last retry failed - show error to user and stop loading
                console.error("🚨 CRITICAL: Failed to create workspace after all retries. User may not have a workspace!");
                setError('Failed to initialize workspace. Please refresh the page or contact support.');
                setLoading(false);
                clearTimeout(loadingTimeout);
              }
            }
          }
        };

        callEnsureWorkspace();
      }

      const ref = doc(db, "users", user.uid);

      unsubscribeSnapshot = onSnapshot(
        ref,
        async (snap) => {
          try {
            if (!snap.exists()) {
              await ensureUserDocExists(user.uid, user.email, user.displayName);
              return;
            }

            const userData = snap.data() as any;
            const activeWorkspaceId = userData.activeWorkspaceId || userData.defaultWorkspaceId;

            // ✅ 1. Always set a base profile from User Data IMMEDIATELY
            // This ensures the app is not blocked by a hanging workspace connection
            const baseProfile: UserProfile = {
              uid: userData.uid ?? user.uid,
              email: userData.email ?? user.email ?? "",
              displayName: userData.displayName ?? user.displayName ?? "",
              tier: normalizeTier(userData.tier),
              isBetaUser: Boolean(userData.isBetaUser),
              status: (userData.status ?? "active") as UserProfile["status"],
              creditsUsed: Number(userData.creditsUsed ?? 0),
              creditsLimit: Number(userData.creditsLimit ?? 10),
              personalCreditsUsed: Number(userData.creditsUsed ?? 0),
              workspaceCreditsUsed: Number(userData.creditsUsed ?? 0),
              connectedPlatforms: Array.isArray(userData.connectedPlatforms)
                ? userData.connectedPlatforms
                : [],
              billingCycleEnd: userData.billingCycleEnd ?? null,
              cancelAtPeriodEnd: Boolean(userData.cancelAtPeriodEnd),
              defaultWorkspaceId: userData.defaultWorkspaceId ?? undefined,
              activeWorkspaceId: activeWorkspaceId,
            };

            setProfile(baseProfile);

            // If we have a workspace, logic below will update the profile again
            // But we don't want to keep 'loading' true forever if workspace lags
            // We'll give workspace valid attempt, but unblock UI
            const isInitialLoad = loading;

            // If we have an active workspace, listen to it for enrichment
            if (activeWorkspaceId) {
              const wsRef = doc(db, "workspaces", activeWorkspaceId);
              // Clean up any old workspace listener
              if ((window as any)._wsUnsubscribe) {
                (window as any)._wsUnsubscribe();
              }

              (window as any)._wsUnsubscribe = onSnapshot(
                wsRef,
                (wsSnap) => {
                  if (!wsSnap.exists()) {
                    console.warn('⚠️ Workspace document missing, falling back to user doc');
                    // We already set base profile, just ensure loading is false
                    setLoading(false);
                    clearTimeout(loadingTimeout);
                    return;
                  }

                  const wsData = wsSnap.data() as any;
                  console.log("📊 Workspace snapshot loaded:", { workspaceId: activeWorkspaceId });

                  // Enrich profile with Workspace data
                  setProfile(prev => {
                    if (!prev) return baseProfile; // Should not happen
                    return {
                      ...prev,
                      // Authority is Workspace doc for these:
                      tier: normalizeTier(wsData.tier || prev.tier),
                      status: (wsData.status ?? prev.status ?? "active") as UserProfile["status"],
                      creditsUsed: Number(wsData.creditsUsed ?? prev.creditsUsed ?? 0),
                      creditsLimit: Number(wsData.creditsLimit ?? prev.creditsLimit ?? 10),
                      billingCycleEnd: wsData.billingCycleEnd ?? prev.billingCycleEnd ?? null,
                      cancelAtPeriodEnd: Boolean(wsData.cancelAtPeriodEnd ?? prev.cancelAtPeriodEnd),
                      workspaceCreditsUsed: Number(wsData.creditsUsed ?? 0),
                    };
                  });
                  setLoading(false);
                  clearTimeout(loadingTimeout);
                },
                (wsErr) => {
                  console.error("❌ Workspace read failed, staying with user doc:", wsErr);
                  // We already set base profile, just stop loading
                  setLoading(false);
                  clearTimeout(loadingTimeout);
                }
              );

              // Ensure we stop loading eventually even if WS hangs, 
              // but we already set profile so UI can render "something".
              // Let's rely on the main timeout to catch extreme hangs, 
              // but we might want to unblock fast?
              // For now, let's keep loading=true until WS returns OR timeout hits
              // BUT since we setProfile(baseProfile), components that check `if (profile)` will start working?
              // `useUserProfile` returns `loading`.
              // If `loading` is true, consumers might show spinner.
              // So we MUST set loading=false if we want to unblock.

              // AGGRESSIVE UNBLOCK:
              // If this is not the very first load, we don't block.
              // If it IS the first load, we give WS a chance (e.g. 2s) then unblock?
              // Or just unblock immediately because "base profile" is valid enough for authorized routes?
              // "useWorkspace" needs activeWorkspaceId. We provided it in baseProfile.
              // So let's allow it.

              // Ideally we wait for WS to get accurate credits, but if it hangs, it kills the app.
              // Let's set loading to false immediately, risking a credit count jump.
              // Actually, user experience is better if we see a spinner for a split second vs broken app.
              // The main issue is the HANG. 
              // I will set loading=false inside the callbacks as before, 
              // BUT I will add a "soft" timeout here specifically for WS.

            } else {
              // No workspace to load
              setLoading(false);
              clearTimeout(loadingTimeout);
            }
          } catch (e: any) {
            console.error("useUserProfile snapshot processing error:", e);
            setError(e?.message ?? "Failed to load user profile.");
            setLoading(false);
            clearTimeout(loadingTimeout);
          }
        },
        (err) => {
          if (err.code === "permission-denied") {
            console.warn(
              "Permission denied for user profile. User might not be fully provisioned yet."
            );
          } else {
            console.error("useUserProfile onSnapshot error:", err);
            setError(err?.message ?? "Failed to subscribe to user profile.");
          }
          setLoading(false);
          clearTimeout(loadingTimeout);
        }
      );
    });

    return () => {
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      if ((window as any)._wsUnsubscribe) (window as any)._wsUnsubscribe();
      unsubscribeAuth();
    };
  }, []);

  const currentTier = useMemo(() => {
    return profile?.tier ?? SubscriptionTier.FREE;
  }, [profile]);

  return { profile, loading, error, currentTier };
}
