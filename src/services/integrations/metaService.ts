
import { MetaAdAccount, DataRow } from '@/types';
import {
  fetchDimensionData,
  fetchCreativePerformanceData,
  fetchMetaAdAccounts as fetchAdAccountsBackend,
  SUPPORTED_DIMENSIONS,
  DEPRECATED_DIMENSIONS
} from './metaBackendClient';

/**
 * Meta Ads Service - Backend Integration
 * 
 * All API calls now go through Firebase Functions for:
 * - Secure token storage
 * - Rate limiting
 * - API call tracking for Standard Access
 */

// Re-export for backward compatibility
export { SUPPORTED_DIMENSIONS, DEPRECATED_DIMENSIONS };

/**
 * Initialize Meta SDK (kept for backward compatibility but not needed for backend calls)
 */
export const initMetaSdk = (appId: string): Promise<void> => {
  return new Promise((resolve) => {
    // SDK is no longer needed for data fetching - all goes through backend
    console.log('🔐 Meta SDK init skipped - using secure backend');
    resolve();
  });
};

/**
 * Login with Meta - redirect to backend OAuth
 */
export const loginWithMeta = async (): Promise<string> => {
  // This is now handled by the backend OAuth flow
  // See UserProfileView.tsx -> connectMetaAccount()
  console.warn('loginWithMeta() is deprecated - use connectMetaAccount() from metaBackendClient');
  return Promise.reject('Use backend OAuth flow');
};

/**
 * Fetch ad accounts - now uses backend
 */
export const fetchAdAccounts = async (accessToken: string): Promise<MetaAdAccount[]> => {
  // Access token is now managed by backend, but we keep the param for compatibility
  try {
    const result = await fetchAdAccountsBackend();
    return result.data.accounts;
  } catch (error) {
    console.error('Failed to fetch ad accounts via backend:', error);
    throw error;
  }
};

// --- SAFETY LAYER: SIMULATION ONLY EXECUTION ---

export const updateAdStatus = async (adId: string, status: 'PAUSED' | 'ACTIVE', accessToken: string): Promise<boolean> => {
  return new Promise((resolve) => {
    console.info(`%c[SIMULATION MODE] Ad ${adId} status would be set to ${status}`, 'color: #f59e0b; font-weight: bold; font-size: 12px;');
    setTimeout(() => { resolve(true); }, 800);
  });
};

export const updateAdSetBudget = async (adSetId: string, dailyBudget: number, accessToken: string): Promise<boolean> => {
  const budgetCents = Math.round(dailyBudget * 100);
  return new Promise((resolve) => {
    console.info(`%c[SIMULATION MODE] AdSet ${adSetId} budget would be set to ${(budgetCents / 100).toFixed(2)}`, 'color: #f59e0b; font-weight: bold; font-size: 12px;');
    setTimeout(() => { resolve(true); }, 800);
  });
};

export const fetchLiveEntityData = async (entityId: string, level: 'AD' | 'ADSET' | 'CAMPAIGN', accessToken: string): Promise<any> => {
  // TODO: Implement backend endpoint for live entity data
  console.warn('fetchLiveEntityData is not yet implemented for backend');
  return null;
};

/**
 * Fetch dimension data - NOW USES BACKEND
 */
export const fetchDimension = async (
  adAccountId: string,
  accessToken: string,
  dimensionKey: string,
  startDate: string,
  endDate: string
): Promise<DataRow[]> => {
  // Check if dimension is deprecated
  if (DEPRECATED_DIMENSIONS.includes(dimensionKey)) {
    console.warn(`⚠️ Dimension ${dimensionKey} is deprecated in Meta API v21 - skipping`);
    return [];
  }

  console.log(`🔍 Fetching dimension via backend: ${dimensionKey} (${startDate} to ${endDate})`);

  try {
    const data = await fetchDimensionData(adAccountId, dimensionKey, startDate, endDate);
    console.log(`✅ ${dimensionKey}: Received ${data.length} rows from backend`);
    return data;
  } catch (error) {
    console.error(`❌ ${dimensionKey} failed:`, error);
    return [];
  }
};

/**
 * Fetch Meta Insights (Creative Performance) - NOW USES BACKEND
 */
export const fetchMetaInsights = async (
  adAccountId: string,
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<DataRow[]> => {
  console.log(`🔍 Fetching Creative Performance via backend (${startDate} to ${endDate})`);

  try {
    const data = await fetchCreativePerformanceData(adAccountId, startDate, endDate);
    console.log(`✅ Creative Performance: Received ${data.length} rows from backend`);
    return data;
  } catch (error) {
    console.error('❌ fetchMetaInsights failed:', error);
    throw error;
  }
};

/**
 * Fetch AdSets Targeting (not yet migrated - returns empty)
 */
export const fetchAdSetsTargeting = async (accountId: string, accessToken: string): Promise<Record<string, any>> => {
  // TODO: Implement backend endpoint
  console.warn('fetchAdSetsTargeting is not yet implemented for backend');
  return {};
};
