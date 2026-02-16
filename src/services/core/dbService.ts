
import { db, storage } from "./firebase";
import { ref, deleteObject } from "firebase/storage";
import { StorageService, CreativeMetadataMinimal, CreativeDNA } from '@/services/storage';
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  Timestamp,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  increment,
  onSnapshot,
  Unsubscribe,
  arrayRemove,
  arrayUnion,
  deleteDoc,
  DocumentData,
} from "firebase/firestore";
import { AdPilotJson, Dataset, SubscriptionTier, LibraryItem, AuditResult, BannerCollection, BannerSizeItem } from '@/types';
import { TIER_CONFIG, getTierConfig } from '@/config/tiers';

// --- FIREBASE USER INTERFACE ---
// Matches the subset of Firebase Auth User we need
export interface FirebaseAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

// --- TYPES ---

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;

  tier: SubscriptionTier;
  status: "active" | "canceled" | "past_due" | "trialing" | "incomplete";

  creditsUsed: number;
  creditsLimit: number;

  personalCreditsUsed?: number;
  workspaceCreditsUsed?: number;

  connectedPlatforms: string[];

  createdAt: Timestamp | null;
  lastLogin: Timestamp | null;

  // Billing (from webhook)
  billingCycleEnd?: Timestamp | null;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;

  // Cancellation scheduling info (from Stripe subscription.updated)
  cancelAt?: Timestamp | null;
  cancelAtPeriodEnd?: boolean;

  fullName?: string;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  currency: string;
  date: Timestamp | null;
  status: "paid" | "failed" | "refunded";
  invoiceUrl?: string;
  description: string;
}

export interface SavedReport {
  id: string;
  userId: string;
  datasetName: string;
  score: number;
  createdAt: Timestamp | null;
  summary: string;
  data: AdPilotJson | AuditResult;
  source?: string;
}

// --- USER PROFILE FUNCTIONS ---

export const subscribeToUserProfile = (
  userId: string,
  callback: (profile: UserProfile | null) => void
): Unsubscribe => {
  const userRef = doc(db, "users", userId);

  return onSnapshot(
    userRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as DocumentData;

        const tier = (data.tier || SubscriptionTier.FREE) as SubscriptionTier;
        const config = getTierConfig(tier);

        callback({
          ...(data as UserProfile),
          tier,
          creditsLimit: (data.creditsLimit ?? config.creditsLimit) as number,
          creditsUsed: (data.creditsUsed ?? 0) as number,
          status: data.status || "active",
          connectedPlatforms: data.connectedPlatforms ?? [],

          // ✅ make sure these exist as proper fields
          cancelAt: data.cancelAt ?? null,
          cancelAtPeriodEnd: Boolean(data.cancelAtPeriodEnd),
          billingCycleEnd: data.billingCycleEnd ?? null,
        });
      } else {
        callback(null);
      }
    },
    (error) => {
      console.error("Profile subscription error:", error);
      callback(null);
    }
  );
};

export const createUserProfile = async (
  user: FirebaseAuthUser,
  additionalData?: { fullName?: string }
): Promise<void> => {
  if (!user) return;

  const userRef = doc(db, "users", user.uid);
  const customerRef = doc(db, "customers", user.uid);

  try {
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      const displayName = additionalData?.fullName || user.displayName || "";
      const defaultTier = SubscriptionTier.FREE;
      const tierConfig = TIER_CONFIG[defaultTier];

      // Calculate initial billing cycle end (30 days from now for Free tier)
      const now = new Date();
      const nextMonth = new Date(now);
      nextMonth.setDate(nextMonth.getDate() + 30);

      const initialProfile = {
        uid: user.uid,
        email: user.email || "",
        displayName: displayName,
        fullName: displayName,
        connectedPlatforms: [],
        createdAt: Timestamp.now(),
        lastLogin: Timestamp.now(),
        tier: defaultTier,
        creditsLimit: tierConfig.creditsLimit,
        creditsUsed: 0,
        status: "active",

        // ✅ init billing fields
        billingCycleEnd: Timestamp.fromDate(nextMonth),
        cancelAt: null,
        cancelAtPeriodEnd: false,
        stripeCustomerId: null,
        stripeSubscriptionId: null,
      };

      await setDoc(userRef, initialProfile);
    } else {
      await updateDoc(userRef, { lastLogin: Timestamp.now() });
    }

    // Stripe Extension customer doc
    const customerSnap = await getDoc(customerRef);
    if (!customerSnap.exists()) {
      await setDoc(
        customerRef,
        {
          email: user.email || "",
          name: additionalData?.fullName || user.displayName || "",
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      );
    }
  } catch (e: any) {
    if (e.code === "permission-denied") {
      console.warn("Firestore access denied. App running in local session mode.");
      return;
    }
    console.error("Error creating/updating user profile:", e.message);
  }
};

export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
  try {
    const docRef = doc(db, "users", userId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    const profileData = docSnap.data() as any;
    const tier = (profileData.tier || SubscriptionTier.FREE) as SubscriptionTier;
    const config = getTierConfig(tier);

    return {
      ...(profileData as UserProfile),
      tier,
      creditsLimit: (profileData.creditsLimit ?? config.creditsLimit) as number,
      creditsUsed: (profileData.creditsUsed ?? 0) as number,
      connectedPlatforms: profileData.connectedPlatforms ?? [],
      status: profileData.status ?? "active",

      cancelAt: profileData.cancelAt ?? null,
      cancelAtPeriodEnd: Boolean(profileData.cancelAtPeriodEnd),
      billingCycleEnd: profileData.billingCycleEnd ?? null,
    };
  } catch (e: any) {
    if (e.code === "permission-denied") return null;
    return null;
  }
};

export const disconnectPlatform = async (userId: string, platform: string) => {
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, {
    connectedPlatforms: arrayRemove(platform)
  });
};

export const connectPlatform = async (userId: string, platform: string) => {
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, {
    connectedPlatforms: arrayUnion(platform)
  });
};

// --- STRIPE EXTENSION CHECKOUT ---

// --- CUSTOM STRIPE CHECKOUT (VIA FUNCTIONS) ---

export const createCheckoutSession = async (
  userId: string,
  priceId: string, // Not used directly in new flow, we need plan name, but keeping arg for signature compat
  planName: "pro" | "advanced", // Explicit argument
  userEmail: string,
  userName: string
): Promise<string> => {
  if (!userId) throw new Error("Invalid User ID");

  // Get Firebase ID token for authentication
  const { getAuth } = await import("firebase/auth");
  const user = getAuth().currentUser;
  if (!user) throw new Error("Must be logged in to create checkout session");
  const idToken = await user.getIdToken();

  // Endpoint assumes Authorization header + plan/email/fullName in body
  const FUNCTION_URL = "https://createcheckoutsession-v3qnb52eaa-uc.a.run.app";

  const response = await fetch(FUNCTION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      plan: planName,
      email: userEmail,
      fullName: userName,
    }),
  });

  if (!response.ok) {
    const txt = await response.text();
    throw new Error(`Checkout failed: ${txt}`);
  }

  const data = await response.json();
  if (data.error) throw new Error(data.error);

  return data.checkoutUrl;
};

// --- BILLING PORTAL (your custom Cloud Run / Function) ---
export async function createBillingPortalSession(uid: string, token: string): Promise<string> {
  if (!uid) throw new Error("User ID is required.");
  if (!token) throw new Error("Missing auth token.");

  // ⬇️ ieliec savu īsto endpoint (no screenshot):
  const ENDPOINT = "https://createbillingportal-v3qnb52eaa-uc.a.run.app";

  const resp = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ return_url: window.location.origin }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(text || `Billing portal failed (${resp.status})`);
  }

  const data = (await resp.json()) as any;
  if (!data?.url) throw new Error("Portal URL missing from backend response.");
  return data.url;
}

// --- PAYMENTS ---
export const getUserPayments = async (userId: string): Promise<PaymentRecord[]> => {
  try {
    const q = query(
      collection(db, `customers/${userId}/payments`),
      orderBy("created", "desc"),
      limit(12)
    );
    const snapshot = await getDocs(q);

    const payments: PaymentRecord[] = [];
    snapshot.forEach((d) => {
      const data: any = d.data();
      payments.push({
        id: d.id,
        amount: (data.amount || 0) / 100,
        currency: data.currency || "eur",
        date: data.created,
        status: data.status,
        invoiceUrl: data.invoice_pdf,
        description: data.description || "Stripe Charge",
      });
    });

    return payments;
  } catch (_e) {
    return [];
  }
};

// ============================================
// BANNER COLLECTIONS
// ============================================

/**
 * Create a new banner collection
 */
export const createBannerCollection = async (
  userId: string,
  collectionData: Omit<BannerCollection, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> => {
  if (userId === "guest") throw new Error("Guest users cannot save collections");

  const docData = {
    ...collectionData,
    userId,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };

  const docRef = await addDoc(collection(db, "banner_collections"), docData);
  return docRef.id;
};

/**
 * Update collection with new size
 */
export const addSizeToCollection = async (
  collectionId: string,
  sizeItem: BannerSizeItem
): Promise<void> => {
  const collectionRef = doc(db, "banner_collections", collectionId);

  await updateDoc(collectionRef, {
    sizes: arrayUnion(sizeItem),
    completedSizes: increment(1),
    updatedAt: Timestamp.now(),
  });
};

/**
 * Update size status in collection
 */
export const updateSizeStatus = async (
  collectionId: string,
  sizeId: string,
  status: 'pending' | 'generating' | 'done' | 'error',
  updates?: Partial<BannerSizeItem>
): Promise<void> => {
  const collectionRef = doc(db, "banner_collections", collectionId);
  const collectionSnap = await getDoc(collectionRef);

  if (!collectionSnap.exists()) throw new Error("Collection not found");

  const data = collectionSnap.data() as BannerCollection;
  const updatedSizes = data.sizes.map(size =>
    size.id === sizeId
      ? { ...size, status, ...updates }
      : size
  );

  await updateDoc(collectionRef, {
    sizes: updatedSizes,
    updatedAt: Timestamp.now(),
  });
};

/**
 * Get user's banner collections
 */
export const getBannerCollections = async (userId: string): Promise<BannerCollection[]> => {
  if (userId === "guest") return [];

  try {
    const q = query(
      collection(db, "banner_collections"),
      where("userId", "==", userId)
    );

    const snapshot = await getDocs(q);
    const collections: BannerCollection[] = [];

    snapshot.forEach(d => {
      collections.push({
        id: d.id,
        ...d.data()
      } as BannerCollection);
    });

    // Sort by date
    collections.sort((a, b) => {
      const dateA = (a.createdAt as any)?.seconds || (typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() / 1000 : 0);
      const dateB = (b.createdAt as any)?.seconds || (typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() / 1000 : 0);
      return dateB - dateA;
    });

    return collections;
  } catch (error) {
    console.error("Error fetching banner collections:", error);
    return [];
  }
};

/**
 * Get single collection by ID
 */
export const getBannerCollection = async (collectionId: string): Promise<BannerCollection | null> => {
  try {
    const docRef = doc(db, "banner_collections", collectionId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    return {
      id: docSnap.id,
      ...docSnap.data()
    } as BannerCollection;
  } catch (error) {
    console.error("Error fetching collection:", error);
    return null;
  }
};

/**
 * Delete banner collection and all associated storage files
 */
export const deleteBannerCollection = async (
  collectionId: string,
  userId: string
): Promise<void> => {
  if (userId === "guest") return;

  try {
    let collectionRef: any;
    let collectionSnap: any;
    let found = false;

    // 1. Try Modern path first (Standard new items)
    try {
      collectionRef = doc(db, `libraries/${userId}/items`, collectionId);
      collectionSnap = await getDoc(collectionRef);
      if (collectionSnap.exists()) {
        found = true;
      }
    } catch (e) {
      console.warn("Error checking modern path:", e);
    }

    // 2. If not found, try Legacy path
    if (!found) {
      try {
        collectionRef = doc(db, "banner_collections", collectionId);
        collectionSnap = await getDoc(collectionRef);
        if (collectionSnap.exists()) {
          found = true;
        }
      } catch (e: any) {
        // Ignore permission denied on legacy path (likely doesn't exist or not allowed)
        if (e.code !== 'permission-denied') {
          console.warn("Error checking legacy path:", e);
        }
      }
    }

    if (!found || !collectionSnap.exists()) {
      console.warn(`Collection ${collectionId} not found in either path`);
      return;
    }

    const data = collectionSnap.data() as any;

    // Security check
    if (data.userId !== userId) {
      console.warn(`Unauthorized deletion attempt on collection ${collectionId}`);
      return;
    }

    // Delete all storage files
    const deletePromises: Promise<void>[] = [];

    // Delete source image if exists
    if (data.sourceImageUrl && data.sourceImageUrl.includes("firebasestorage")) {
      try {
        const sourceRef = ref(storage, data.sourceImageUrl);
        deletePromises.push(deleteObject(sourceRef));
      } catch (e) {
        console.warn("Source image deletion failed:", e);
      }
    }

    // Delete all size images
    // Handle both 'sizes' (Legacy) and 'banners' (Modern) structures if mapped
    const itemsToDelete = data.banners || data.sizes || [];

    for (const item of itemsToDelete) {
      // Logic for modern 'banners' (item.url) vs legacy 'sizes' (item.imageUrl or item.storagePath)
      const url = item.url || item.imageUrl;
      const path = item.storagePath;

      if ((url && url.includes("firebasestorage")) || path) {
        try {
          // If we have an explicit storage path, use it. Otherwise refFromURL
          const fileRef = path ? ref(storage, path) : ref(storage, url);
          deletePromises.push(deleteObject(fileRef));
        } catch (e) {
          console.warn(`Item deletion failed:`, e);
        }
      }
    }

    await Promise.allSettled(deletePromises);

    // Delete Firestore document
    await deleteDoc(collectionRef);

  } catch (error) {
    console.error("Error deleting collection:", error);
    throw error;
  }
};

/**
 * Upload banner image to Storage and return URL
 */
export const uploadBannerImage = async (
  workspaceId: string,
  collectionId: string,
  bannerId: string,
  file: File,
  fullDNA?: Partial<CreativeDNA>
): Promise<{ imageUrl: string; metadata: CreativeMetadataMinimal }> => {
  try {
    console.log(`[dbService] uploadBannerImage called for ${bannerId}`);
    console.log(`[dbService] fullDNA passed:`, fullDNA ? JSON.stringify(fullDNA).slice(0, 200) + '...' : 'undefined');

    const url = await StorageService.uploadBanner(workspaceId, bannerId, file);

    const defaultMetadata: CreativeDNA = {
      id: bannerId,
      type: 'banner',
      source: 'user_upload',
      uploaded_at: new Date().toISOString(),
      file_url: url,
      dimensions: {
        width: 0,
        height: 0,
        aspect_ratio: "unknown",
        format: "unknown"
      },
      file_size: file.size,
      content_type: file.type,
      brand_compliance: {
        uses_brand_colors: false,
        uses_brand_fonts: false,
        logo_present: false,
        compliance_score: 0
      }
    };

    const metadata = { ...defaultMetadata, ...fullDNA };
    console.log(`[dbService] Final metadata to save:`, Object.keys(metadata));

    await StorageService.saveCreativeDNA(workspaceId, bannerId, metadata);

    return { imageUrl: url, metadata };
  } catch (error: any) {
    console.error("Upload failed:", error);
    throw error;
  }
};


// --- REPORTS ---
export const saveAnalysisReport = async (userId: string, dataset: Dataset, analysis: AdPilotJson | AuditResult) => {
  if (userId === "guest") return null;

  try {
    const profile = await getUserProfile(userId);
    if (profile) {
      if ((profile.creditsUsed ?? 0) >= (profile.creditsLimit ?? 0)) {
        throw new Error("Monthly analysis limit reached. Please upgrade.");
      }
    }
  } catch (e: any) {
    if (e.code === "permission-denied") console.warn("Skipping usage check due to permissions.");
    else throw e;
  }

  const reportData = {
    userId,
    datasetName: dataset.name,
    score: (analysis as any).score?.value || (analysis as any).confidence || 0,
    summary: (analysis as any).detailed_verdict?.verdict?.headline || (analysis as any).executiveSummary?.period || "Analysis Report",
    data: JSON.parse(JSON.stringify(analysis)),
    createdAt: Timestamp.now(),
    source: dataset.source,
  };

  let docRef;
  if (dataset.id) {
    // If ID is provided (e.g. from Asset Upload), use it to match Storage ID
    docRef = doc(db, "reports", dataset.id);
    await setDoc(docRef, reportData);
  } else {
    // Otherwise generate random ID
    docRef = await addDoc(collection(db, "reports"), reportData);
  }

  try {
    const userRef = doc(db, "users", userId);
    await updateDoc(userRef, { creditsUsed: increment(1) });
  } catch (_incErr) { }
  return docRef.id;
};

export const getUserHistory = async (userId: string): Promise<SavedReport[]> => {
  if (userId === "guest") return [];
  const reports: SavedReport[] = [];
  try {
    const q = query(
      collection(db, "reports"),
      where("userId", "==", userId)
      // Removed limit(20) to ensure all reports are loaded and client-side sorted
    );
    const querySnapshot = await getDocs(q);
    querySnapshot.forEach((d) => {
      const data = d.data();
      // Normalize uploadDate to createdAt for CSV uploads
      const createdAt = data.createdAt || data.uploadDate;

      // Filter out invalid records (missing timestamp) to prevent crashes
      if (createdAt && typeof createdAt.seconds === 'number') {
        reports.push({
          id: d.id,
          ...data,
          createdAt: createdAt // Ensure uniform field
        } as SavedReport);
      }
    });

    // Client-side sorting to avoid index requirements
    reports.sort((a, b) => {
      const dateA = a.createdAt?.seconds || 0;
      const dateB = b.createdAt?.seconds || 0;
      return dateB - dateA;
    });
  } catch (e) {
    console.warn("History fetch issue:", e);
  }
  return reports;
};

export const getLibraryItems = async (userId: string): Promise<LibraryItem[]> => {
  if (userId === "guest") return [];

  try {
    const items: LibraryItem[] = [];

    // 1. Fetch Legacy Reports
    const reports = await getUserHistory(userId);
    reports.forEach((r: any) => {
      let type: LibraryItem['type'] = 'CSV';
      if (r.source === 'GEN') type = 'STRATEGY';
      else if (r.source === 'META') type = 'CREATIVE';
      else if (r.source === 'CREATIVE_ASSET') type = 'ASSET';

      const data = r.data || {};
      let thumbnailUrl = r.type === 'image' ? r.downloadURL : undefined; // Default check

      // Map thumbnails for different types
      if (type === 'ASSET' && data.verified_result?.creative_url) {
        thumbnailUrl = data.verified_result.creative_url;
      } else if (type === 'CREATIVE' && data.ad_content?.visual?.image_url) {
        thumbnailUrl = data.ad_content.visual.image_url;
      }

      items.push({
        id: r.id,
        type: type,
        title: r.datasetName || 'Untitled Analysis',
        createdAt: r.createdAt,
        status: 'completed',
        analysisId: r.id,
        description: r.summary,
        data: r.data,
        source: r.source,
        thumbnailUrl: thumbnailUrl
      });
    });

    // 2. Fetch Performance Intelligence Results
    const analysisQuery = query(
      collection(db, "analysis_results"),
      where("userId", "==", userId)
      // Removed limit(20)
    );

    const analysisSnapshot = await getDocs(analysisQuery);
    analysisSnapshot.forEach(d => {
      const data = d.data();
      items.push({
        id: d.id,
        type: 'CSV', // Using CSV type icon for data audits for now, or could define a new type
        title: data.name,
        createdAt: data.createdAt,
        status: data.status,
        analysisId: d.id,
        description: `Performance Intelligence Audit (${data.config?.auditType || 'QUICK'})`,
        data: data.results, // The result structure matches AuditResult
        source: 'AUDIT_SEARCH' // Distinct source
      });
    });

    // 3. NEW: Fetch Banner Collections
    // Legacy: getBannerCollections fetches from 'banner_collections' (old path)
    const collections = await getBannerCollections(userId);

    // Modern: Fetch from 'libraries/{userId}/items' (new standardized path)
    const libraryItemsQuery = query(collection(db, `libraries/${userId}/items`));
    const libraryItemsSnap = await getDocs(libraryItemsQuery);

    libraryItemsSnap.forEach(doc => {
      const data = doc.data();
      if (data.type === 'BANNER_COLLECTION') {
        collections.push({
          id: doc.id,
          name: data.title,
          createdAt: data.createdAt instanceof String ? Timestamp.fromDate(new Date(data.createdAt as string)) : data.createdAt || Timestamp.now(),
          completedSizes: data.itemCount || 0,
          totalSizes: data.itemCount || 0,
          status: 'completed',
          sizes: [], // We don't need full sizes here for list view
          sourceThumbnailUrl: data.thumbnailUrl,
          userId: userId,
          ...data.collectionData // merge extra data
        } as any);
      }
    });

    // Deduplicate by ID in case we have overlap (unlikely if utilizing different paths)
    const uniqueCollections = Array.from(new Map(collections.map(item => [item.id, item])).values());

    uniqueCollections.forEach(col => {
      items.push({
        id: col.id,
        type: 'BANNER_COLLECTION',
        title: col.name,
        createdAt: col.createdAt,
        status: col.completedSizes === col.totalSizes ? 'completed' : 'processing',
        description: `${col.completedSizes}/${col.totalSizes} sizes generated`,
        source: 'BANNER_COLLECTION',

        // Collection-specific
        isCollection: true,
        collectionData: col,
        itemCount: col.items?.length || col.sizes?.length || col.completedSizes || 0,
        thumbnailUrl: col.sourceThumbnailUrl || col.sizes?.[0]?.thumbnailUrl,

        // ✅ NEW: Populate sizes from banners if available (for LibraryView expansion)
        sizes: col.banners ? col.banners.map((b: any) => ({
          id: b.id,
          width: b.width,
          height: b.height,
          ratio: b.aspect_ratio || 'custom',
          imageUrl: b.url || b.thumbnail_url,
          thumbnailUrl: b.thumbnail_url || b.url,
          status: 'done'
        })) : (col.sizes || [])
      });
    });

    // Sort combined list
    items.sort((a, b) => {
      const dateA = a.createdAt?.seconds || (typeof a.createdAt === 'string' ? new Date(a.createdAt).getTime() / 1000 : 0);
      const dateB = b.createdAt?.seconds || (typeof b.createdAt === 'string' ? new Date(b.createdAt).getTime() / 1000 : 0);
      return dateB - dateA;
    });

    return items;

  } catch (error) {
    console.error("Error fetching library items:", error);
    return [];
  }
};

export const deleteReport = async (reportId: string, userId: string) => {
  if (userId === "guest") return;

  try {
    let deleted = false;

    // 1. Try deleting from 'reports' (Legacy & Strategy/Creative)
    const reportRef = doc(db, "reports", reportId);
    const reportSnap = await getDoc(reportRef);

    if (reportSnap.exists()) {
      const data = reportSnap.data();
      if (data.userId !== userId) {
        console.warn(`Unauthorized deletion attempt on reports/${reportId}`);
      } else {
        // Check for associated storage file (Creative Upgrade)
        const creativeUrl = data.data?.verified_result?.creative_url;
        if (creativeUrl && typeof creativeUrl === 'string' && creativeUrl.includes("firebasestorage")) {
          try {
            const fileRef = ref(storage, creativeUrl);
            await deleteObject(fileRef);
          } catch (storageErr) {
            console.warn("Retaining storage file (or already deleted):", storageErr);
          }
        }
        await deleteDoc(reportRef);
        deleted = true;
      }
    }

    // 2. Try deleting from 'analysis_results' (Performance Intelligence)
    const analysisRef = doc(db, "analysis_results", reportId);
    const analysisSnap = await getDoc(analysisRef);

    if (analysisSnap.exists()) {
      const data = analysisSnap.data();
      if (data.userId === userId) {
        await deleteDoc(analysisRef);
        deleted = true;
      } else {
        console.warn(`Unauthorized deletion attempt on analysis_results/${reportId}`);
      }
    }

    if (!deleted && !reportSnap.exists() && !analysisSnap.exists()) {
      console.warn(`Report ${reportId} not found in either collection.`);
    }

  } catch (error) {
    console.error("Error deleting report:", error);
    throw error;
  }
};
