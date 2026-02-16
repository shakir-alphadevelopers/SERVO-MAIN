import { getFunctions, httpsCallable } from 'firebase/functions';

const functions = getFunctions();

// ============================================================================
// META AUTH FUNCTIONS
// ============================================================================
export const getMetaAuthUrl = httpsCallable<
    { frontendUrl?: string; returnPath?: string },
    { authUrl: string }
>(functions, 'getMetaAuthUrl');

export const checkMetaTokenHealth = httpsCallable<void, any>(functions, 'checkMetaTokenHealth');
export const fetchMetaAdAccounts = httpsCallable<void, { accounts: any[] }>(functions, 'fetchMetaAdAccounts');
export const disconnectMeta = httpsCallable<void, { success: boolean }>(functions, 'disconnectMeta');

// ============================================================================
// META SYNC FUNCTIONS
// ============================================================================
export const queueMetaSync = httpsCallable<void, { queued: boolean; reason?: string; message?: string }>(functions, 'queueMetaSync');

// ============================================================================
// META DATA FUNCTIONS (Backend Fetching)
// ============================================================================

// Fetch a single dimension
export const fetchMetaDimension = httpsCallable<
    { adAccountId: string; dimensionKey: string; startDate: string; endDate: string },
    { data: any[]; error?: string }
>(functions, 'fetchMetaDimension');

// Fetch creative performance (ads with insights)
export const fetchMetaCreativePerformance = httpsCallable<
    { adAccountId: string; startDate: string; endDate: string },
    { data: any[] }
>(functions, 'fetchMetaCreativePerformance');

// Batch fetch multiple dimensions in one call (CHUNKED PARALLEL - 3 at a time)
export const fetchMetaDimensionsBatch = httpsCallable<
    { adAccountId: string; dimensions: string[]; startDate: string; endDate: string },
    { results: Record<string, any[]>; errors: Record<string, string> }
>(functions, 'fetchMetaDimensionsBatch');

// Legacy functions for backward compatibility
export const fetchMetaInsights = httpsCallable<
    { adAccountId: string; dateRange: { since: string; until: string }; options?: any },
    { insights: any[] }
>(functions, 'fetchMetaInsights');

export const fetchMetaCampaigns = httpsCallable<
    { adAccountId: string },
    { campaigns: any[] }
>(functions, 'fetchMetaCampaigns');

export const fetchMetaCampaignStructure = httpsCallable<
    { adAccountId: string },
    { campaigns: any[] }
>(functions, 'fetchMetaCampaignStructure');

// ============================================================================
// SUPPORTED DIMENSIONS (v21 compatible)
// ============================================================================
export const SUPPORTED_DIMENSIONS = [
    'DIM_TIME',
    'DIM_AGE',
    'DIM_GENDER',
    'DIM_AGE_GENDER',
    'DIM_PLATFORM',
    'DIM_PLACEMENT',
    'DIM_DEVICE',
    'DIM_PLATFORM_DEVICE',
    'DIM_COUNTRY',
    'DIM_TIME_OF_DAY',
    'DIM_AUDIENCE_SEGMENTS',
    'DIM_CREATIVE_RELATION'
];

// Deprecated dimensions (removed in v21)
export const DEPRECATED_DIMENSIONS = [
    'DIM_MEDIA_TYPE',
    'DIM_ACTION_DESTINATION',
    'DIM_CONVERSION_DEVICE'
];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Connect Meta account - redirects to OAuth flow
 */
export const connectMetaAccount = async (returnPath?: string) => {
    try {
        const path = returnPath || window.location.pathname;
        const result = await getMetaAuthUrl({
            frontendUrl: window.location.origin,
            returnPath: path
        });
        if (result.data.authUrl) {
            console.log('🔗 Redirecting to Meta OAuth...', { returnPath: path });
            window.location.href = result.data.authUrl;
        }
    } catch (error) {
        console.error('Failed to get Meta auth URL:', error);
        throw error;
    }
};

/**
 * Check if Meta token is still valid
 */
export const checkMetaConnection = async () => {
    try {
        const result = await checkMetaTokenHealth();
        return result.data;
    } catch (error: any) {
        if (error.code === 'permission-denied' || error.code === 'not-found') {
            return { isValid: false, needsReauth: true };
        }
        throw error;
    }
};

/**
 * Trigger Meta data sync
 */
export const syncMetaData = async () => {
    try {
        const result = await queueMetaSync();
        return result.data;
    } catch (error) {
        console.error('Failed to queue Meta sync:', error);
        throw error;
    }
};

/**
 * Disconnect Meta account
 */
export const disconnectMetaAccount = async () => {
    try {
        const result = await disconnectMeta();
        return result.data;
    } catch (error) {
        console.error('Failed to disconnect Meta:', error);
        throw error;
    }
};

/**
 * Fetch dimension data from backend (single dimension)
 */
export const fetchDimensionData = async (
    adAccountId: string,
    dimensionKey: string,
    startDate: string,
    endDate: string
): Promise<any[]> => {
    try {
        const result = await fetchMetaDimension({ adAccountId, dimensionKey, startDate, endDate });
        if (result.data.error) {
            console.warn(`Dimension ${dimensionKey} skipped:`, result.data.error);
            return [];
        }
        return result.data.data;
    } catch (error) {
        console.error(`Failed to fetch ${dimensionKey}:`, error);
        throw error;
    }
};

/**
 * Fetch creative performance from backend
 */
export const fetchCreativePerformanceData = async (
    adAccountId: string,
    startDate: string,
    endDate: string
): Promise<any[]> => {
    try {
        const result = await fetchMetaCreativePerformance({ adAccountId, startDate, endDate });
        return result.data.data;
    } catch (error) {
        console.error('Failed to fetch creative performance:', error);
        throw error;
    }
};

/**
 * Batch fetch all dimensions (OPTIMIZED - chunked parallel processing)
 * Backend processes 3 dimensions in parallel, then next 3, etc.
 * Total time: ~12-15 seconds for 12 dimensions
 */
export const fetchAllDimensionsBatch = async (
    adAccountId: string,
    startDate: string,
    endDate: string,
    dimensions?: string[]
): Promise<{ results: Record<string, any[]>; errors: Record<string, string> }> => {
    try {
        console.log('📊 Fetching dimensions via optimized batch (3 parallel × 4 chunks)...');
        const result = await fetchMetaDimensionsBatch({
            adAccountId,
            dimensions: dimensions || SUPPORTED_DIMENSIONS,
            startDate,
            endDate
        });

        const successCount = Object.keys(result.data.results).length;
        const errorCount = Object.keys(result.data.errors).length;
        console.log(`✅ Batch complete: ${successCount} success, ${errorCount} errors`);

        return result.data;
    } catch (error) {
        console.error('Failed to batch fetch dimensions:', error);
        throw error;
    }
};

/**
 * Fetch nested campaign structure from backend
 */
export const fetchCampaignStructure = async (
    adAccountId: string
): Promise<any> => {
    try {
        const result = await fetchMetaCampaignStructure({ adAccountId });
        return result.data;
    } catch (error) {
        console.error('Failed to fetch campaign structure:', error);
        throw error;
    }
};

// Legacy alias
export const fetchAllDimensions = fetchAllDimensionsBatch;