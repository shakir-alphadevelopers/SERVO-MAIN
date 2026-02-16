const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');
const { getMetaToken } = require('./modules/meta/tokenManager');
const { trackMetaSuccess, trackMetaError } = require('./modules/meta/apiClient');
const axios = require('axios');

const db = admin.firestore();
const BASE_URL = 'https://graph.facebook.com/v21.0';

// ============================================================================
// CONFIGURATION: Rate Limiting & Concurrency (OPTIMIZED FOR CHUNKED PARALLEL)
// ============================================================================
const RATE_LIMIT_DELAY = 150; // 150ms between calls
const MAX_CONCURRENT_REQUESTS = 3; // Max parallel requests per chunk
const MAX_RETRIES = 3;
const RETRY_DELAY_BASE = 1000; // 1 second base delay
const CHUNK_SIZE = 3; // 3 dimensions in parallel per chunk
const CHUNK_DELAY = 300; // 300ms delay between chunks

// Track last call time for rate limiting
let lastCallTime = 0;
let activeRequests = 0;
const requestQueue = [];

// ============================================================================
// CACHE: Campaign Structure (5-minute TTL)
// ============================================================================
const structureCache = new Map(); // adAccountId -> { data, timestamp }
const CACHE_TTL = 5 * 60 * 1000;


// ============================================================================
// SAFE LOGGING
// ============================================================================
function safeLog(message, data = {}) {
    const safeData = { ...data };
    if (safeData.access_token) safeData.access_token = '[REDACTED]';
    if (safeData.accessToken) safeData.accessToken = '[REDACTED]';
    if (safeData.params?.access_token) {
        safeData.params = { ...safeData.params, access_token: '[REDACTED]' };
    }
    logger.info(message, safeData);
}

function safeError(message, data = {}) {
    const safeData = { ...data };
    if (safeData.access_token) safeData.access_token = '[REDACTED]';
    if (safeData.accessToken) safeData.accessToken = '[REDACTED]';
    logger.error(message, safeData);
}

// ============================================================================
// HELPER: Split array into chunks
// ============================================================================
function chunkArray(array, chunkSize) {
    const chunks = [];
    for (let i = 0; i < array.length; i += chunkSize) {
        chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
}

// ============================================================================
// HELPER: Normalize ad account ID (always ensure act_ prefix)
// ============================================================================
function normalizeAdAccountId(id) {
    if (!id) return id;
    const cleanId = String(id).replace(/^act_/, '');
    return `act_${cleanId}`;
}

// ============================================================================
// CONCURRENCY CONTROL
// ============================================================================
async function acquireSemaphore() {
    return new Promise((resolve) => {
        const tryAcquire = () => {
            if (activeRequests < MAX_CONCURRENT_REQUESTS) {
                activeRequests++;
                resolve();
            } else {
                requestQueue.push(tryAcquire);
            }
        };
        tryAcquire();
    });
}

function releaseSemaphore() {
    activeRequests--;
    if (requestQueue.length > 0) {
        const next = requestQueue.shift();
        next();
    }
}

// ============================================================================
// RATE LIMITING
// ============================================================================
async function enforceRateLimit() {
    const now = Date.now();
    const timeSinceLastCall = now - lastCallTime;
    if (timeSinceLastCall < RATE_LIMIT_DELAY) {
        await new Promise(r => setTimeout(r, RATE_LIMIT_DELAY - timeSinceLastCall));
    }
    lastCallTime = Date.now();
}

// ============================================================================
// BREAKDOWN WHITELIST (Meta API v21)
// ============================================================================
const VALID_BREAKDOWNS = {
    campaign: [
        'age', 'gender', 'age,gender', 'country', 'region', 'dma',
        'impression_device', 'publisher_platform', 'platform_position',
        'publisher_platform,platform_position', 'publisher_platform,impression_device',
        'device_platform', 'hourly_stats_aggregated_by_advertiser_time_zone',
        'hourly_stats_aggregated_by_audience_time_zone'
    ],
    adset: [
        'age', 'gender', 'age,gender', 'country', 'region', 'dma',
        'impression_device', 'publisher_platform', 'platform_position',
        'publisher_platform,platform_position', 'publisher_platform,impression_device'
    ],
    ad: [
        'age', 'gender', 'age,gender', 'country', 'impression_device',
        'publisher_platform', 'platform_position',
        'publisher_platform,platform_position', 'ad_format_asset'
    ]
};

const DEPRECATED_BREAKDOWNS = [
    'product_id', 'frequency_value', 'place_page_id',
    'media_asset_url', 'action_destination', 'conversion_device', 'media_type'
];

// ============================================================================
// DIMENSION CONFIGURATION (ALL WITH DAILY GRANULARITY for better analysis)
// ============================================================================
const DIMENSION_CONFIG = {
    DIM_TIME: { breakdowns: '', timeIncrement: '1', level: 'campaign', description: 'Daily time series' },
    DIM_AGE: { breakdowns: 'age', timeIncrement: '1', level: 'campaign', description: 'Age groups (daily)' },
    DIM_GENDER: { breakdowns: 'gender', timeIncrement: '1', level: 'campaign', description: 'Gender (daily)' },
    DIM_AGE_GENDER: { breakdowns: 'age,gender', timeIncrement: '1', level: 'campaign', description: 'Age & Gender (daily)' },
    DIM_PLATFORM: { breakdowns: 'publisher_platform', timeIncrement: '1', level: 'campaign', description: 'Platform (daily)' },
    DIM_PLACEMENT: { breakdowns: 'publisher_platform,platform_position', timeIncrement: '1', level: 'campaign', description: 'Placements (daily)' },
    DIM_DEVICE: { breakdowns: 'impression_device', timeIncrement: '1', level: 'campaign', description: 'Device (daily)' },
    DIM_PLATFORM_DEVICE: { breakdowns: 'publisher_platform,impression_device', timeIncrement: '1', level: 'campaign', description: 'Platform + Device (daily)' },
    DIM_COUNTRY: { breakdowns: 'country', timeIncrement: '1', level: 'campaign', description: 'Country (daily)' },
    DIM_TIME_OF_DAY: { breakdowns: 'hourly_stats_aggregated_by_advertiser_time_zone', timeIncrement: '', level: 'campaign', description: 'Hourly' },
    DIM_AUDIENCE_SEGMENTS: { breakdowns: 'dma', timeIncrement: '1', level: 'adset', description: 'DMA segments (daily)' },
    DIM_CREATIVE_RELATION: { breakdowns: 'ad_format_asset', timeIncrement: '1', level: 'ad', description: 'Creative format (daily)' }
};

// ============================================================================
// EXTENDED METRICS
// ✅ FIXED: Removed campaign_name, adset_name, ad_name (they're requested explicitly in params)
// ============================================================================
const EXTENDED_METRICS = [
    'spend', 'impressions', 'reach', 'frequency',
    'clicks', 'cpc', 'ctr', 'cpm',
    'inline_link_clicks', 'inline_link_click_ctr',
    'actions', 'action_values',
    'purchase_roas', 'website_purchase_roas',
    'cost_per_action_type',
    'cost_per_thruplay', 'cost_per_inline_link_click', 'cost_per_unique_click',
    'video_avg_time_watched_actions', 'video_play_actions',
    'video_p25_watched_actions', 'video_p50_watched_actions',
    'video_p75_watched_actions', 'video_p95_watched_actions', 'video_p100_watched_actions',
    'video_continuous_2_sec_watched_actions', 'video_thruplay_watched_actions'
].join(',');

// ============================================================================
// HELPERS
// ============================================================================
function isValidBreakdown(breakdown, level) {
    if (!breakdown) return true;
    const parts = breakdown.split(',');
    for (const part of parts) {
        if (DEPRECATED_BREAKDOWNS.includes(part.trim())) return false;
    }
    return (VALID_BREAKDOWNS[level] || []).includes(breakdown);
}

function buildInsightsParams(config, startDate, endDate) {
    const params = {
        time_range: JSON.stringify({ since: startDate, until: endDate }),
        level: config.level,
        fields: EXTENDED_METRICS
    };
    if (config.timeIncrement) params.time_increment = config.timeIncrement;
    if (config.breakdowns) params.breakdowns = config.breakdowns;
    return params;
}

function getVal(arr, types, sumAll = true) {
    if (!arr) return 0;
    if (!sumAll) {
        const match = arr.find(a => types.includes(a.action_type));
        return match ? parseFloat(match.value) : 0;
    }
    return arr.reduce((acc, curr) => types.includes(curr.action_type) ? acc + parseFloat(curr.value) : acc, 0);
}

function getCost(arr, types) {
    if (!arr) return 0;
    const match = arr.find(a => types.includes(a.action_type));
    return match ? parseFloat(match.value) : 0;
}

// ============================================================================
// META API CALL
// ✅ FIXED: Enhanced error logging to show full Meta API error response
// ============================================================================
async function metaApiCall(userId, accessToken, endpoint, params = {}, options = {}) {
    await acquireSemaphore();
    try {
        await enforceRateLimit();
        const { retryCount = 0, fallbackWithoutBreakdown = false } = options;
        const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;

        // Safe log of request
        safeLog(`Meta API Request: GET ${endpoint}`, { params: { ...params, access_token: '[REDACTED]' } });

        // 🌐 DEBUG: Log exact outgoing request for Meta verification
        logger.info('🌐 META_API_OUTGOING', {
            endpoint: url,
            method: 'GET',
            timestamp: new Date().toISOString(),
            hasAccessToken: !!accessToken,
            paramsKeys: Object.keys(params)
        });

        try {
            const response = await axios.get(url, {
                params: { ...params, access_token: accessToken },
                timeout: 60000
            });
            await trackMetaSuccess(userId, 1, response.headers);
            return response.data;
        } catch (error) {
            const errorCode = error.response?.data?.error?.code;
            const subcode = error.response?.data?.error?.error_subcode;
            const errorMessage = error.response?.data?.error?.message || error.message;
            const fbTraceId = error.response?.headers?.['x-fb-trace-id'];

            // ✅ ENHANCED: Log full error details
            safeError(`Meta API Error: ${errorMessage}`, {
                status: error.response?.status,
                errorCode,
                subcode,
                fbTraceId,
                endpoint,
                fullErrorData: error.response?.data,
                params: { ...params, access_token: '[REDACTED]' }
            });

            // Handle breakdown errors
            if (errorCode === 100 && errorMessage.includes('breakdowns') && fallbackWithoutBreakdown) {
                safeLog('Error 100: Retrying without breakdowns');
                const fieldsWithoutBreakdown = params.fields.replace(/\.breakdowns\([^)]+\)/, '');
                return metaApiCall(userId, accessToken, endpoint, { ...params, fields: fieldsWithoutBreakdown }, { fallbackWithoutBreakdown: false });
            }

            // Handle rate limiting
            if ((errorCode === 17 || errorCode === 4 || error.response?.status === 429) && retryCount < MAX_RETRIES) {
                const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
                safeLog(`Rate limited. Retrying in ${delay}ms... (Attempt ${retryCount + 1}/${MAX_RETRIES})`);
                await new Promise(r => setTimeout(r, delay));
                return metaApiCall(userId, accessToken, endpoint, params, { ...options, retryCount: retryCount + 1 });
            }

            // Handle server errors
            if ([500, 502, 503].includes(error.response?.status) && retryCount < MAX_RETRIES) {
                const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
                safeLog(`Server error ${error.response?.status}. Retrying in ${delay}ms... (Attempt ${retryCount + 1}/${MAX_RETRIES})`);
                await new Promise(r => setTimeout(r, delay));
                return metaApiCall(userId, accessToken, endpoint, params, { ...options, retryCount: retryCount + 1 });
            }

            await trackMetaError(userId);
            throw error;
        }
    } finally {
        releaseSemaphore();
    }
}

// ============================================================================
// PAGINATION
// ============================================================================
async function fetchAllPages(userId, accessToken, endpoint, params, options = {}) {
    const { maxPages = 50 } = options;
    const allData = [];
    let currentPage = 0;
    let afterCursor = null;

    while (currentPage < maxPages) {
        currentPage++;
        const requestParams = { ...params };
        if (afterCursor) requestParams.after = afterCursor;

        const response = await metaApiCall(userId, accessToken, endpoint, requestParams, { fallbackWithoutBreakdown: true });

        let pageData = [], paging = null;
        if (response.insights?.data) {
            pageData = response.insights.data;
            paging = response.insights.paging;
        } else if (response.data) {
            pageData = response.data;
            paging = response.paging;
        }

        allData.push(...pageData);

        if (paging?.cursors?.after && pageData.length > 0) {
            afterCursor = paging.cursors.after;
        } else {
            break;
        }
    }
    return allData;
}

// ============================================================================
// DATA MAPPING
// ============================================================================
function mapInsightToRow(item, breakdowns = '') {
    const spend = parseFloat(item.spend || '0');
    const impressions = parseInt(item.impressions || '0');
    const reach = parseInt(item.reach || '0');
    const frequency = parseFloat(item.frequency || '0');
    const clicks = parseInt(item.clicks || '0');
    const linkClicks = parseInt(item.inline_link_clicks || '0');

    let purchasesTotal = getVal(item.actions, ['purchase'], false);
    if (purchasesTotal === 0) purchasesTotal = getVal(item.actions, ['omni_purchase'], false);

    let revTotal = getVal(item.action_values, ['purchase'], false);
    if (revTotal === 0) revTotal = getVal(item.action_values, ['omni_purchase'], false);

    let leadsTotal = getVal(item.actions, ['lead'], false);
    if (leadsTotal === 0) leadsTotal = getVal(item.actions, ['leadgen_grouped'], false);

    let roasPurchase = getVal(item.purchase_roas, ['purchase', 'omni_purchase'], false);
    if (roasPurchase === 0 && spend > 0 && revTotal > 0) roasPurchase = revTotal / spend;

    const row = {
        'Campaign Name': item.campaign_name,
        'Campaign ID': item.campaign_id,
        'Ad Set Name': item.adset_name,
        'Ad Name': item.ad_name,
        'Date Start': item.date_start,
        'Date Stop': item.date_stop,
        'Impressions': impressions,
        'Reach': reach,
        'Frequency': frequency,
        'Amount Spent (EUR)': spend,
        'CPM (cost per 1,000 impressions) (EUR)': parseFloat(item.cpm || '0'),
        'Clicks (all)': clicks,
        'CTR (all)': parseFloat(item.ctr || '0'),
        'CPC (all) (EUR)': parseFloat(item.cpc || '0'),
        'Purchases': purchasesTotal,
        'Website purchases': getVal(item.actions, ['offsite_conversion.fb_pixel_purchase'], false),
        'Meta purchases': getVal(item.actions, ['on-facebook_purchase'], false),
        'Offline purchases': getVal(item.actions, ['offline_conversion.purchase'], false),
        'In-app purchases': getVal(item.actions, ['app_custom_event.fb_mobile_purchase'], false),
        'Cost per purchase (EUR)': getCost(item.cost_per_action_type, ['purchase', 'omni_purchase']),
        'Purchases conversion value': revTotal,
        'Website purchases conversion value': getVal(item.action_values, ['offsite_conversion.fb_pixel_purchase'], false),
        'Offline purchases conversion value': getVal(item.action_values, ['offline_conversion.purchase'], false),
        'Meta purchase conversion value': getVal(item.action_values, ['on-facebook_purchase'], false),
        'In-app purchases conversion value': getVal(item.action_values, ['app_custom_event.fb_mobile_purchase'], false),
        'Leads': leadsTotal,
        'Website leads': getVal(item.actions, ['offsite_conversion.fb_pixel_lead'], false),
        'Meta leads': getVal(item.actions, ['on-facebook_lead'], false),
        'Cost per Lead (EUR)': getCost(item.cost_per_action_type, ['lead', 'leadgen_grouped']),
        'Purchase ROAS (return on ad spend)': roasPurchase,
        'Website purchase ROAS (return on advertising spend)': getVal(item.website_purchase_roas, ['offsite_conversion.fb_pixel_purchase'], false),
        'Website checkouts initiated': getVal(item.actions, ['initiate_checkout'], false),
        'Website checkouts initiated conversion value': getVal(item.action_values, ['initiate_checkout'], false),
        'Cost per checkout initiated (EUR)': getCost(item.cost_per_action_type, ['initiate_checkout']),
        'Landing page views': getVal(item.actions, ['landing_page_view']),
        'Landing page views rate per link clicks': linkClicks > 0 ? getVal(item.actions, ['landing_page_view']) / linkClicks : 0,
        'Result indicator': purchasesTotal + leadsTotal,
        'Video plays': getVal(item.video_play_actions, ['video_view']),
        '2-second continuous video plays': getVal(item.video_continuous_2_sec_watched_actions, ['video_view']),
        '3-second video plays': getVal(item.video_play_actions, ['video_view']),
        'ThruPlays': getVal(item.video_thruplay_watched_actions, ['video_view']),
        'Video average play time': getVal(item.video_avg_time_watched_actions, ['video_view']),
        'Video plays at 25%': getVal(item.video_p25_watched_actions, ['video_view']),
        'Video plays at 50%': getVal(item.video_p50_watched_actions, ['video_view']),
        'Video plays at 75%': getVal(item.video_p75_watched_actions, ['video_view']),
        'Video plays at 95%': getVal(item.video_p95_watched_actions, ['video_view']),
        'Video plays at 100%': getVal(item.video_p100_watched_actions, ['video_view']),
        'Cost per ThruPlay (EUR)': parseFloat(item.cost_per_thruplay?.[0]?.value || '0'),
        'Cost per 2-second continuous video play (EUR)': getCost(item.cost_per_action_type, ['video_continuous_2_sec_watched_actions']),
        'Cost per 3-second video play (EUR)': getCost(item.cost_per_action_type, ['video_view'])
    };

    if (breakdowns) {
        breakdowns.split(',').forEach(key => { if (item[key]) row[key] = item[key]; });
    }
    return row;
}

// ============================================================================
// INTERNAL: Fetch single dimension
// ============================================================================
async function fetchSingleDimension(userId, accessToken, adAccountId, dimensionKey, startDate, endDate) {
    const normalizedAccountId = normalizeAdAccountId(adAccountId);
    const config = DIMENSION_CONFIG[dimensionKey];
    if (!config) return { dimensionKey, data: [], error: `${dimensionKey} not supported` };
    if (config.breakdowns && !isValidBreakdown(config.breakdowns, config.level)) {
        return { dimensionKey, data: [], error: `Invalid breakdown: ${config.breakdowns}` };
    }

    try {
        const params = buildInsightsParams(config, startDate, endDate);
        const allData = await fetchAllPages(userId, accessToken, `/${normalizedAccountId}/insights`, { ...params, limit: 500 }, { maxPages: 20 });
        const mapped = allData.map(item => mapInsightToRow(item, config.breakdowns));
        return { dimensionKey, data: mapped, error: null };
    } catch (error) {
        return { dimensionKey, data: [], error: error.response?.data?.error?.message || error.message };
    }
}

// ============================================================================
// CLOUD FUNCTION: Fetch single dimension
// ============================================================================
exports.fetchMetaDimension = onCall({ timeoutSeconds: 300, memory: '1GiB' }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'User must be authenticated');

    const { adAccountId: rawAdAccountId, dimensionKey, startDate, endDate } = request.data;
    const adAccountId = normalizeAdAccountId(rawAdAccountId);
    if (!rawAdAccountId || !dimensionKey || !startDate || !endDate) {
        throw new HttpsError('invalid-argument', 'Missing required parameters');
    }

    const config = DIMENSION_CONFIG[dimensionKey];
    if (!config) return { data: [], error: `${dimensionKey} not supported` };
    if (config.breakdowns && !isValidBreakdown(config.breakdowns, config.level)) {
        return { data: [], error: `Invalid breakdown for ${dimensionKey}` };
    }

    try {
        const token = await getMetaToken(userId);
        const params = buildInsightsParams(config, startDate, endDate);

        safeLog(`Fetching ${dimensionKey}`, { userId, adAccountId, level: config.level });

        const allData = await fetchAllPages(userId, token.accessToken, `/${adAccountId}/insights`, { ...params, limit: 500 }, { maxPages: 50 });
        const mapped = allData.map(item => mapInsightToRow(item, config.breakdowns));

        safeLog(`${dimensionKey}: ${mapped.length} rows`, { userId });
        return { data: mapped };

    } catch (error) {
        safeError(`Fetch ${dimensionKey} failed`, { userId, error: error.message });

        if (error.response?.status === 401 || error.response?.status === 403) {
            throw new HttpsError('permission-denied', 'Token invalid - please reconnect');
        }
        if (error.response?.data?.error?.code === 100) {
            return { data: [], error: error.response?.data?.error?.message };
        }
        throw new HttpsError('internal', error.message);
    }
});

// ============================================================================
// CLOUD FUNCTION: Fetch creative performance
// ✅ FIXED: Token fetched at start & enhanced logging
// ============================================================================
exports.fetchMetaCreativePerformance = onCall({ timeoutSeconds: 300, memory: '1GiB' }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'User must be authenticated');

    const { adAccountId, startDate, endDate } = request.data;
    if (!adAccountId || !startDate || !endDate) {
        throw new HttpsError('invalid-argument', 'Missing required parameters');
    }

    try {
        // ✅ FIX: Fetch token first!
        const token = await getMetaToken(userId);

        // ✅ Ensure adAccountId has act_ prefix
        const normalizedAccountId = adAccountId.startsWith('act_') ? adAccountId : `act_${adAccountId}`;

        const params = {
            time_range: JSON.stringify({ since: startDate, until: endDate }),
            time_increment: 1,
            // ✅ FIXED: campaign_name, adset_name, ad_name are NOT in EXTENDED_METRICS anymore
            fields: `ad_id,ad_name,adset_id,adset_name,campaign_id,campaign_name,${EXTENDED_METRICS}`,
            level: 'ad'
        };

        safeLog('Fetching creative performance via insights edge', {
            userId,
            adAccountId: normalizedAccountId,
            dateRange: `${startDate} to ${endDate}`
        });

        // ✅ ENHANCED: Log the exact params being sent
        safeLog('Insights API params', { params: { ...params, access_token: '[REDACTED]' } });

        const insights = await fetchAllPages(userId, token.accessToken, `/${normalizedAccountId}/insights`, { ...params, limit: 300 }, { maxPages: 20 });

        safeLog(`Fetched ${insights.length} insight rows. Fetching ad creative details...`);

        // To get creative details (thumbnail etc), we fetch ads
        const ads = await fetchAllPages(userId, token.accessToken, `/${normalizedAccountId}/ads`, {
            fields: 'id,name,creative{id,thumbnail_url,image_url,title,body,call_to_action_type}',
            limit: 500
        });

        const adsMap = new Map(ads.map(ad => [ad.id, ad]));
        const mappedData = [];

        insights.forEach(insight => {
            const ad = adsMap.get(insight.ad_id);
            const spend = parseFloat(insight.spend || '0');
            let purchases = getVal(insight.actions, ['purchase'], false);
            if (purchases === 0) purchases = getVal(insight.actions, ['omni_purchase'], false);
            let revenue = getVal(insight.action_values, ['purchase'], false);
            if (revenue === 0) revenue = getVal(insight.action_values, ['omni_purchase'], false);
            let roas = getVal(insight.purchase_roas, ['purchase', 'omni_purchase'], false);
            if (roas === 0 && spend > 0 && revenue > 0) roas = revenue / spend;

            mappedData.push({
                'Ad Name': insight.ad_name || ad?.name,
                'Ad ID': insight.ad_id,
                'Campaign Name': insight.campaign_name,
                'Ad Set Name': insight.adset_name,
                'Date Start': insight.date_start,
                'Date Stop': insight.date_stop,
                'Creative Thumbnail': ad?.creative?.thumbnail_url || ad?.creative?.image_url,
                'Creative Title': ad?.creative?.title,
                'Creative Body': ad?.creative?.body,
                'Spend': spend,
                'Impressions': parseInt(insight.impressions || '0'),
                'Clicks': parseInt(insight.clicks || '0'),
                'Purchases': purchases,
                'Revenue': revenue,
                'ROAS': roas,
                'Video P50': getVal(insight.video_p50_watched_actions, ['video_view']),
                'Video P100': getVal(insight.video_p100_watched_actions, ['video_view']),
                'ThruPlays': getVal(insight.video_thruplay_watched_actions, ['video_view'])
            });
        });

        safeLog(`Creative: ${mappedData.length} rows from ${ads.length} ads`, { userId });
        return { data: mappedData };

    } catch (error) {
        // ✅ ENHANCED: Log full error details
        safeError('Creative fetch failed', {
            userId,
            error: error.message,
            errorCode: error.response?.data?.error?.code,
            errorSubcode: error.response?.data?.error?.error_subcode,
            fullError: error.response?.data
        });
        if (error.response?.status === 401 || error.response?.status === 403) {
            throw new HttpsError('permission-denied', 'Token invalid - please reconnect');
        }
        throw new HttpsError('internal', error.message);
    }
});

// ============================================================================
// CLOUD FUNCTION: Batch fetch with CHUNKED PARALLEL processing
// ============================================================================
async function fetchMetaDimensionsBatchInternal(userId, data) {
    const { adAccountId: rawAdAccountId, dimensions, startDate, endDate, forceRefresh } = data;
    const adAccountId = normalizeAdAccountId(rawAdAccountId);
    if (!rawAdAccountId || !dimensions || !startDate || !endDate) {
        throw new Error('Missing required parameters for batch fetch');
    }

    try {
        const token = await getMetaToken(userId);
        const results = {};
        const errors = {};
        let successCount = 0;

        // Split into chunks of 3
        const chunks = chunkArray(dimensions, CHUNK_SIZE);

        safeLog(`Batch: ${dimensions.length} dims in ${chunks.length} chunks (${CHUNK_SIZE} parallel each)`, { userId });

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            safeLog(`Chunk ${i + 1}/${chunks.length}: [${chunk.join(', ')}]`, { userId });

            // Process chunk IN PARALLEL (3 at once)
            const chunkPromises = chunk.map(dimKey =>
                fetchSingleDimension(userId, token.accessToken, adAccountId, dimKey, startDate, endDate)
            );
            const chunkResults = await Promise.all(chunkPromises);

            // Collect results
            for (const res of chunkResults) {
                if (res.error) {
                    errors[res.dimensionKey] = res.error;
                    safeLog(`${res.dimensionKey}: FAILED - ${res.error}`, { userId });
                } else {
                    results[res.dimensionKey] = res.data;
                    successCount++;
                    safeLog(`${res.dimensionKey}: OK (${res.data.length} rows)`, { userId });
                }
            }

            // Delay between chunks
            if (i < chunks.length - 1) {
                await new Promise(r => setTimeout(r, CHUNK_DELAY));
            }
        }

        // Successes are already tracked individually within metaApiCall inside fetchSingleDimension

        safeLog(`Batch complete: ${successCount}/${dimensions.length} OK`, { userId });
        return { results, errors };

    } catch (error) {
        safeError('Batch failed', { userId, error: error.message });
        throw error;
    }
}

exports.fetchMetaDimensionsBatchInternal = fetchMetaDimensionsBatchInternal;

exports.fetchMetaDimensionsBatch = onCall({ timeoutSeconds: 300, memory: '1GiB' }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'User must be authenticated');

    try {
        return await fetchMetaDimensionsBatchInternal(userId, request.data);
    } catch (error) {
        throw new HttpsError('internal', error.message);
    }
});

// ============================================================================
// EXPORTS
// ============================================================================
exports.SUPPORTED_DIMENSIONS = Object.keys(DIMENSION_CONFIG);
exports.DIMENSION_CONFIG = DIMENSION_CONFIG;

// ============================================================================
// BUDGET OPTIMIZATION DETECTION (CBO vs ABO)
// ============================================================================

/**
 * Detects whether campaign uses Campaign Budget Optimization (CBO) or Ad Set Budget Optimization (ABO)
 * 
 * CBO indicators:
 * - campaign.daily_budget OR campaign.lifetime_budget is set
 * - campaign.budget_rebalancing is present
 * 
 * ABO indicators:
 * - adset.daily_budget OR adset.lifetime_budget is set
 * - Campaign has no budget fields
 * 
 * @param {Object} campaign - Campaign object from Meta API
 * @param {Array} adSets - Ad sets belonging to this campaign
 * @returns {Object} { budget_level: 'campaign' | 'adset', budget_optimization: 'CBO' | 'ABO', budget_amount: number, budget_type: 'daily' | 'lifetime' }
 */
function detectBudgetOptimization(campaign, adSets = []) {
    // Check campaign-level budget (CBO)
    const campaignDailyBudget = parseFloat(campaign.daily_budget || '0');
    const campaignLifetimeBudget = parseFloat(campaign.lifetime_budget || '0');
    const hasCampaignBudget = campaignDailyBudget > 0 || campaignLifetimeBudget > 0;

    if (hasCampaignBudget) {
        return {
            budget_level: 'campaign',
            budget_optimization: 'CBO',
            budget_amount: campaignDailyBudget > 0 ? campaignDailyBudget : campaignLifetimeBudget,
            budget_type: campaignDailyBudget > 0 ? 'daily' : 'lifetime',
            budget_currency: campaign.currency || 'EUR'
        };
    }

    // Check ad set-level budget (ABO)
    // If any ad set has budget, it's ABO
    for (const adSet of adSets) {
        const adSetDailyBudget = parseFloat(adSet.daily_budget || '0');
        const adSetLifetimeBudget = parseFloat(adSet.lifetime_budget || '0');

        if (adSetDailyBudget > 0 || adSetLifetimeBudget > 0) {
            return {
                budget_level: 'adset',
                budget_optimization: 'ABO',
                budget_amount: adSetDailyBudget > 0 ? adSetDailyBudget : adSetLifetimeBudget,
                budget_type: adSetDailyBudget > 0 ? 'daily' : 'lifetime',
                budget_currency: adSet.currency || campaign.currency || 'EUR'
            };
        }
    }

    // Default fallback (assume CBO if unclear)
    return {
        budget_level: 'campaign',
        budget_optimization: 'CBO',
        budget_amount: 0,
        budget_type: 'daily',
        budget_currency: campaign.currency || 'EUR'
    };
}

/**
 * Detect learning phase status for campaign/ad set
 * Meta needs ~50 optimization events to exit learning
 * 
 * @param {Object} entity - Campaign or AdSet object
 * @param {Object} insights - Recent insights data (last 7 days)
 * @returns {Object} Learning phase status
 */
function detectLearningPhase(entity, insights = {}) {
    const LEARNING_THRESHOLD = 50;

    const result = {
        status: 'COMPLETED',
        progress_percent: 100,
        events_current: 0,
        events_needed: LEARNING_THRESHOLD,
        estimated_days_remaining: 0,
        reason: ''
    };

    // Method 1: Check effective_status
    if (entity.effective_status === 'PENDING_REVIEW' ||
        entity.effective_status === 'IN_PROCESS' ||
        entity.effective_status === 'PENDING_BILLING_INFO') {
        result.status = 'ACTIVE';
        result.progress_percent = 0;
        result.reason = 'Campaign pending or processing';
        return result;
    }

    // Method 2: Check learning_stage field (if available from Meta)
    if (entity.learning_stage === 'LEARNING') {
        result.status = 'ACTIVE';
        result.progress_percent = 25; // Estimate
        result.reason = 'Meta reports learning phase active';
        return result;
    }

    // Method 3: Estimate from optimization events
    // Count conversions/results from insights
    let optimizationEvents = 0;

    if (insights.actions && Array.isArray(insights.actions)) {
        // Sum up primary conversion events
        const conversionTypes = [
            'purchase', 'omni_purchase',
            'lead', 'leadgen_grouped',
            'complete_registration',
            'app_install'
        ];

        for (const action of insights.actions) {
            if (conversionTypes.includes(action.action_type)) {
                optimizationEvents += parseInt(action.value || 0);
            }
        }
    }

    result.events_current = optimizationEvents;

    if (optimizationEvents < LEARNING_THRESHOLD) {
        result.status = 'ACTIVE';
        result.progress_percent = Math.round((optimizationEvents / LEARNING_THRESHOLD) * 100);
        result.events_needed = LEARNING_THRESHOLD - optimizationEvents;

        // Estimate days remaining based on current velocity
        if (optimizationEvents > 0 && insights.days_analyzed) {
            const dailyRate = optimizationEvents / insights.days_analyzed;
            if (dailyRate > 0) {
                result.estimated_days_remaining = Math.ceil(result.events_needed / dailyRate);
            }
        }

        result.reason = `Only ${optimizationEvents} optimization events (need ${LEARNING_THRESHOLD})`;
    } else {
        result.reason = `${optimizationEvents} events exceeds threshold`;
    }

    return result;
}

/**
 * Detect bid strategy from campaign/adset
 */
function detectBidStrategy(entity) {
    // Check for bid_strategy field
    if (entity.bid_strategy) {
        return {
            strategy: entity.bid_strategy,
            type: mapBidStrategyType(entity.bid_strategy)
        };
    }

    // Infer from optimization_goal and bid_amount
    if (entity.bid_amount && entity.bid_amount > 0) {
        return {
            strategy: 'COST_CAP',
            type: 'cost_controlled',
            bid_amount: parseFloat(entity.bid_amount) / 100 // Convert from cents
        };
    }

    return {
        strategy: 'LOWEST_COST',
        type: 'auto'
    };
}

function mapBidStrategyType(strategy) {
    const mapping = {
        'LOWEST_COST_WITHOUT_CAP': 'auto',
        'LOWEST_COST_WITH_BID_CAP': 'cost_controlled',
        'COST_CAP': 'cost_controlled',
        'LOWEST_COST_WITH_MIN_ROAS': 'value_controlled'
    };
    return mapping[strategy] || 'auto';
}

/**
 * Enriches campaign data with budget optimization info
 * Call this after fetching campaigns and ad sets
 */
function enrichCampaignsWithBudgetInfo(campaigns, adSetsByCampaign, insightsByCampaign = {}) {
    return campaigns.map(campaign => {
        const campaignAdSets = adSetsByCampaign[campaign.id] || [];
        const campaignInsights = insightsByCampaign[campaign.id] || {};

        const budgetInfo = detectBudgetOptimization(campaign, campaignAdSets);
        const learningPhase = detectLearningPhase(campaign, campaignInsights);
        const bidStrategy = detectBidStrategy(campaign);

        return {
            ...campaign,
            budget_info: budgetInfo,
            learning_phase: learningPhase,
            bid_strategy: bidStrategy,
            ad_sets: campaignAdSets.map(adSet => {
                const adSetLearning = detectLearningPhase(adSet, {});
                return {
                    ...adSet,
                    parent_budget_level: budgetInfo.budget_level,
                    parent_budget_optimization: budgetInfo.budget_optimization,
                    learning_phase: adSetLearning,
                    bid_strategy: detectBidStrategy(adSet),
                    ads: adSet.ads || []
                };
            })
        };
    });
}

exports.detectBudgetOptimization = detectBudgetOptimization;
exports.enrichCampaignsWithBudgetInfo = enrichCampaignsWithBudgetInfo;
exports.detectLearningPhase = detectLearningPhase;
exports.detectBidStrategy = detectBidStrategy;

// ============================================================================
// CLOUD FUNCTION: Fetch Account Structure with Budget Info
// ============================================================================
exports.fetchMetaAccountStructure = onCall({ timeoutSeconds: 120, memory: '1GiB' }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'User must be authenticated');

    const { adAccountId: rawAdAccountId } = request.data;
    if (!rawAdAccountId) {
        throw new HttpsError('invalid-argument', 'ad_account_id is required');
    }

    const adAccountId = normalizeAdAccountId(rawAdAccountId);

    try {
        const token = await getMetaToken(userId);

        // Fetch campaigns with budget fields
        const campaigns = await fetchAllPages(
            userId,
            token.accessToken,
            `/${adAccountId}/campaigns`,
            {
                fields: [
                    'id',
                    'name',
                    'status',
                    'effective_status',
                    'objective',
                    'daily_budget',
                    'lifetime_budget',
                    'budget_remaining',
                    'budget_rebalance_flag',
                    'special_ad_categories',
                    'bid_strategy',
                    'buying_type',
                    'created_time',
                    'updated_time',
                    'start_time',
                    'stop_time'
                ].join(','),
                limit: 100
            }
        );

        // Fetch ad sets with budget fields
        const adSets = await fetchAllPages(
            userId,
            token.accessToken,
            `/${adAccountId}/adsets`,
            {
                fields: [
                    'id',
                    'name',
                    'campaign_id',
                    'status',
                    'effective_status',
                    'daily_budget',
                    'lifetime_budget',
                    'targeting',
                    'optimization_goal',
                    'billing_event',
                    'bid_amount',
                    'bid_strategy',
                    'learning_stage',
                    'attribution_spec',
                    'created_time',
                    'start_time',
                    'end_time'
                ].join(','),
                limit: 200
            }
        );

        // Fetch ads
        const ads = await fetchAllPages(
            userId,
            token.accessToken,
            `/${adAccountId}/ads`,
            {
                fields: [
                    'id',
                    'name',
                    'campaign_id',
                    'adset_id',
                    'status',
                    'effective_status',
                    'creative{id,thumbnail_url,title,body}'
                ].join(','),
                limit: 500
            }
        );

        // Group ads by ad set
        const adsByAdSet = {};
        for (const ad of ads) {
            const adSetId = ad.adset_id;
            if (!adsByAdSet[adSetId]) {
                adsByAdSet[adSetId] = [];
            }
            adsByAdSet[adSetId].push(ad);
        }

        // Group ad sets by campaign
        const adSetsByCampaign = {};
        for (const adSet of adSets) {
            const campaignId = adSet.campaign_id;
            if (!adSetsByCampaign[campaignId]) {
                adSetsByCampaign[campaignId] = [];
            }
            adSetsByCampaign[campaignId].push({
                ...adSet,
                ads: adsByAdSet[adSet.id] || []
            });
        }

        // Enrich with budget info
        const enrichedCampaigns = enrichCampaignsWithBudgetInfo(campaigns, adSetsByCampaign);

        // Build account context
        const accountContext = {
            ad_account_id: adAccountId,
            total_campaigns: enrichedCampaigns.length,
            total_ad_sets: adSets.length,
            total_ads: ads.length,
            currency: enrichedCampaigns.length > 0 ? enrichedCampaigns[0].budget_info?.budget_currency : (adSets.length > 0 ? adSets[0].currency : 'EUR'),
            campaigns_with_cbo: enrichedCampaigns
                .filter(c => c.budget_info?.budget_optimization === 'CBO')
                .map(c => c.id),
            campaigns_with_abo: enrichedCampaigns
                .filter(c => c.budget_info?.budget_optimization === 'ABO')
                .map(c => c.id),
            campaigns_in_learning: enrichedCampaigns
                .filter(c => c.learning_phase?.status === 'ACTIVE')
                .map(c => c.id),
            default_budget_optimization: enrichedCampaigns.length > 0
                ? (enrichedCampaigns.filter(c => c.budget_info?.budget_optimization === 'CBO').length > enrichedCampaigns.length / 2 ? 'CBO' : 'ABO')
                : 'CBO'
        };

        safeLog('Account structure fetched', {
            userId,
            adAccountId,
            campaignCount: enrichedCampaigns.length,
            adSetCount: adSets.length,
            cboCount: accountContext.campaigns_with_cbo.length,
            aboCount: accountContext.campaigns_with_abo.length
        });

        return {
            campaigns: enrichedCampaigns,
            account_context: accountContext
        };

    } catch (error) {
        safeError('Account structure fetch failed', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * CLOUD FUNCTION: Fetch Nested Campaign Structure
 * Optimized for AI context with filtering and caching
 */
exports.fetchMetaCampaignStructure = onCall({ timeoutSeconds: 60, memory: '512MiB' }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'User must be authenticated');

    const { adAccountId: rawAdAccountId } = request.data;
    if (!rawAdAccountId) {
        throw new HttpsError('invalid-argument', 'adAccountId is required');
    }

    const adAccountId = normalizeAdAccountId(rawAdAccountId);
    const now = Date.now();

    // Check Cache
    const cached = structureCache.get(adAccountId);
    if (cached && now - cached.timestamp < CACHE_TTL) {
        safeLog('Returning cached campaign structure', { adAccountId });
        return cached.data;
    }

    try {
        const token = await getMetaToken(userId);

        // Nested query for efficiency
        const endpoint = `/${adAccountId}/campaigns`;
        const params = {
            fields: 'id,name,daily_budget,lifetime_budget,effective_status,adsets{id,name,effective_status,ads{id,name,effective_status}}',
            filtering: JSON.stringify([
                { field: 'effective_status', operator: 'IN', value: ['ACTIVE', 'PAUSED'] }
            ]),
            limit: 50
        };

        safeLog('Fetching nested campaign structure', { adAccountId });
        const response = await metaApiCall(userId, token.accessToken, endpoint, params);

        const structure = {
            campaigns: (response.data || []).map(c => ({
                id: c.id,
                name: c.name,
                daily_budget: c.daily_budget,
                lifetime_budget: c.lifetime_budget,
                effective_status: c.effective_status,
                adsets: (c.adsets?.data || []).map(as => ({
                    id: as.id,
                    name: as.name,
                    effective_status: as.effective_status,
                    ads: (as.ads?.data || []).map(a => ({
                        id: a.id,
                        name: a.name,
                        effective_status: a.effective_status
                    }))
                }))
            }))
        };

        // Update Cache
        structureCache.set(adAccountId, { data: structure, timestamp: now });

        return structure;

    } catch (error) {
        safeError('Fetch campaign structure failed', { userId, adAccountId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});