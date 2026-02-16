
// src/config/tiers.ts
import { SubscriptionTier } from "../types";

/**
 * Tier configuration used by frontend to render pricing & benefits.
 * Backend remains the authority for current user tier & limits,
 * but UI uses this config to display plan details consistently.
 */

export interface TierFeature {
  name: string;
  included: boolean;
  limit?: string | number;
}

export interface TierConfig {
  id: SubscriptionTier;
  name: string;
  price: number;
  currency: string;
  stripePriceId?: string; // Optional for Free
  description: string;

  // UI display + backend enforcement should align on this number
  creditsLimit: number;

  badge?: string;
  color: string;
  textColor: string;
  borderColor: string;

  features: TierFeature[];
}

/**
 * IMPORTANT:
 * - Keep these values aligned with your Pricing UI copy.
 * - Backend should enforce creditsLimit; frontend only displays it.
 */
export const TIER_CONFIG: Record<SubscriptionTier, TierConfig> = {
  [SubscriptionTier.FREE]: {
    id: SubscriptionTier.FREE,
    name: "Free",
    price: 0,
    currency: "€",
    description: "Essential tools for beginners to audit data manually.",
    creditsLimit: 10,
    color: "bg-emerald-100",
    textColor: "text-emerald-700",
    borderColor: "border-emerald-200",
    features: [
      { name: "CSV Upload & Analysis", included: true },
      { name: "10 Analyses / Month", included: true, limit: 10 },
      { name: "Basic PDF Export", included: true },
      { name: "Meta Integration", included: false },
      { name: "Creative Audit", included: true },
      { name: "Strategy Simulation", included: true },
    ],
  },

  [SubscriptionTier.PRO]: {
    id: SubscriptionTier.PRO,
    name: "Pro",
    price: 29,
    currency: "€",
    stripePriceId: "price_1Smx3q7f8OnGk5DIhleSOfHO",
    description: "For freelancers & solo marketers needing automation.",
    creditsLimit: 50,
    badge: "Popular",
    color: "bg-indigo-100",
    textColor: "text-indigo-700",
    borderColor: "border-indigo-200",
    features: [
      { name: "CSV Upload & Analysis", included: true },
      { name: "50 Analyses / Month", included: true, limit: 50 },
      { name: "Advanced PDF Reports", included: true },
      { name: "1 Meta Account Included", included: true, limit: 1 },
      { name: "Creative Audit", included: true },
      { name: "Strategy Simulation", included: true },
    ],
  },

  [SubscriptionTier.ADVANCED]: {
    id: SubscriptionTier.ADVANCED,
    name: "Advanced",
    price: 99,
    currency: "€",
    stripePriceId: "price_1Smx4e7f8OnGk5DI3bWUI4pQ",
    description: "For agencies managing multiple client accounts.",
    creditsLimit: 500,
    badge: "Agency",
    color: "bg-purple-100",
    textColor: "text-purple-700",
    borderColor: "border-purple-200",
    features: [
      { name: "CSV Upload & Analysis", included: true },
      { name: "500 Analyses / Month", included: true, limit: 500 },
      { name: "White-label Reports", included: true },
      { name: "10 Meta Accounts", included: true, limit: 10 },
      { name: "Priority Processing", included: true },
      { name: "Dedicated Support", included: true },
      { name: "Creative Audit", included: true },
      { name: "Strategy Simulation", included: true },
    ],
  },
};

/**
 * Defines tier ordering for comparing plans in UI:
 * free < pro < advanced
 */
export const TIER_ORDER: SubscriptionTier[] = [
  SubscriptionTier.FREE,
  SubscriptionTier.PRO,
  SubscriptionTier.ADVANCED,
];

export const compareTiers = (a: SubscriptionTier, b: SubscriptionTier): number =>
  TIER_ORDER.indexOf(a) - TIER_ORDER.indexOf(b);

/**
 * Normalize tier values coming from Firestore or other sources.
 */
export const normalizeTier = (tier: unknown): SubscriptionTier => {
  if (!tier) return SubscriptionTier.FREE;

  if (Object.values(SubscriptionTier as any).includes(tier)) {
    return tier as SubscriptionTier;
  }

  if (typeof tier === "string") {
    const t = tier.trim().toLowerCase();

    if (t === "free") return SubscriptionTier.FREE;
    if (t === "pro") return SubscriptionTier.PRO;
    if (t === "advanced") return SubscriptionTier.ADVANCED;
    if (t === "agency") return SubscriptionTier.ADVANCED;

    // Handles "FREE"/"PRO"/"ADVANCED" as string keys (if stored that way)
    if (t === "subscriptiontier.free") return SubscriptionTier.FREE;
    if (t === "subscriptiontier.pro") return SubscriptionTier.PRO;
    if (t === "subscriptiontier.advanced") return SubscriptionTier.ADVANCED;
  }

  return SubscriptionTier.FREE;
};

export const getTierConfig = (tier: unknown): TierConfig => {
  const normalized = normalizeTier(tier);
  return TIER_CONFIG[normalized] ?? TIER_CONFIG[SubscriptionTier.FREE];
};

export const isUpgrade = (current: SubscriptionTier, target: SubscriptionTier) =>
  compareTiers(target, current) > 0;

export const isDowngrade = (current: SubscriptionTier, target: SubscriptionTier) =>
  compareTiers(target, current) < 0;
