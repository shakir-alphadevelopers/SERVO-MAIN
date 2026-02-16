// backend/functions/metaSync.js

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');
const { MetaAPIClient, fetchInsights, fetchCampaigns, fetchAds, trackMetaSuccess, trackMetaError } = require('./modules/meta/apiClient');
const { fetchMetaDimensionsBatchInternal, SUPPORTED_DIMENSIONS } = require('./metaData');
const { getMetaToken } = require('./modules/meta/tokenManager');

const db = admin.firestore();

/**
 * Normalize ad account ID (always ensure act_ prefix)
 */
function normalizeAdAccountId(id) {
    if (!id) return id;
    const cleanId = String(id).replace(/^act_/, '');
    return `act_${cleanId}`;
}

/**
 * Smart detection: Find ad accounts with recent activity
 */
async function getAccountsWithRecentActivity(userId, allAccounts) {
    const activeAccounts = [];
    const token = await getMetaToken(userId);

    logger.info(`🔍 Checking ${allAccounts.length} accounts for activity...`);

    const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const endDate = new Date().toISOString().split('T')[0];

    for (const account of allAccounts) {
        try {
            const normalizedAccountId = normalizeAdAccountId(account.id);

            // 🌐 DEBUG: Log outgoing Meta API call
            logger.info('🌐 META_API_OUTGOING', {
                endpoint: `/${normalizedAccountId}/insights`,
                method: 'GET',
                timestamp: new Date().toISOString()
            });

            // Quick check: Get spend for last 7 days
            const response = await fetch(
                `https://graph.facebook.com/v21.0/${normalizedAccountId}/insights?` +
                new URLSearchParams({
                    access_token: token.accessToken,
                    fields: 'spend,impressions',
                    time_range: JSON.stringify({ since: startDate, until: endDate })
                })
            );

            const data = await response.json();

            if (response.ok && !data.error) {
                const headersObj = response.headers ? Object.fromEntries(response.headers.entries()) : null;
                await trackMetaSuccess(userId, 1, headersObj);
            } else {
                await trackMetaError(userId);
            }

            if (data.error) {
                logger.warn(`⚠️  Account ${account.name || account.id}: API error - ${data.error.message}`);
                continue;
            }

            const spend = parseFloat(data.data?.[0]?.spend || 0);
            const impressions = parseInt(data.data?.[0]?.impressions || 0);

            if (spend > 0 || impressions > 0) {
                logger.info(`✅ Account ${account.name || account.id}: €${spend.toFixed(2)} spend, ${impressions.toLocaleString()} impressions (ACTIVE)`);
                activeAccounts.push({
                    ...account,
                    recentSpend: spend,
                    recentImpressions: impressions
                });
            } else {
                logger.info(`⏭️  Account ${account.name || account.id}: No activity (SKIP)`);
            }

            // Small delay to avoid rate limits
            await new Promise(resolve => setTimeout(resolve, 200));

        } catch (error) {
            await trackMetaError(userId);
            logger.warn(`⚠️  Account ${account.name || account.id}: Check failed - ${error.message} (SKIP)`);
        }
    }

    logger.info(`📊 Found ${activeAccounts.length}/${allAccounts.length} active accounts`);
    return activeAccounts;
}

/**
 * Sync single ad account
 */
async function syncMetaAccount(userId, account) {
    const { id: adAccountId, name: accountName, daysBack = 7 } = account;

    try {
        logger.info(`🔄 [ACCOUNT SYNC] ${accountName} (${adAccountId})`);

        const dimensions = SUPPORTED_DIMENSIONS;
        const startDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0];
        const endDate = new Date()
            .toISOString()
            .split('T')[0];

        logger.info(`   Date range: ${startDate} to ${endDate}`);

        const batchResult = await fetchMetaDimensionsBatchInternal(userId, {
            adAccountId,
            dimensions,
            startDate,
            endDate,
            forceRefresh: true
        });

        const apiCalls = dimensions.length;

        logger.info(`✅ [ACCOUNT SYNC] ${accountName}: ${apiCalls} API calls completed`);

        return {
            success: true,
            apiCalls,
            data: batchResult.results || {}
        };

    } catch (error) {
        logger.error(`❌ [ACCOUNT SYNC] ${accountName} failed:`, error.message);
        throw error;
    }
}

/**
 * Get all ad accounts for a user
 */
async function getUserAdAccounts(userId) {
    const userDoc = await db.collection('users').doc(userId).get();
    const userData = userDoc.data();

    // Check for explicitly configured accounts
    if (userData.metaAdAccounts && Array.isArray(userData.metaAdAccounts)) {
        logger.info(`📋 User ${userId}: Found ${userData.metaAdAccounts.length} configured accounts`);
        return userData.metaAdAccounts.filter(acc => acc.enabled !== false);
    }

    // Fallback: Try to fetch from Meta API
    try {
        const token = await getMetaToken(userId);
        const response = await fetch(
            `https://graph.facebook.com/v21.0/me/adaccounts?` +
            new URLSearchParams({
                access_token: token.accessToken,
                fields: 'id,name,currency,account_status'
            })
        );

        const data = await response.json();

        if (response.ok && !data.error) {
            const headersObj = response.headers ? Object.fromEntries(response.headers.entries()) : null;
            await trackMetaSuccess(userId, 1, headersObj);
        } else {
            await trackMetaError(userId);
        }

        if (data.data && Array.isArray(data.data)) {
            const accounts = data.data
                .filter(acc => acc.account_status === 1) // Active accounts only
                .map(acc => ({
                    id: acc.id,
                    name: acc.name,
                    currency: acc.currency,
                    enabled: true,
                    daysBack: 7
                }));

            logger.info(`📋 User ${userId}: Fetched ${accounts.length} active accounts from Meta API`);

            // Save to Firestore for future use
            await db.collection('users').doc(userId).update({
                metaAdAccounts: accounts,
                metaAdAccountsLastFetch: admin.firestore.Timestamp.now()
            });

            return accounts;
        }
    } catch (error) {
        logger.error(`Failed to fetch ad accounts from Meta API:`, error.message);
    }

    // Last fallback: Use single account from metaAdAccountId
    if (userData.metaAdAccountId) {
        logger.info(`📋 User ${userId}: Using single account from metaAdAccountId`);
        return [{
            id: userData.metaAdAccountId,
            name: 'Default Account',
            enabled: true,
            daysBack: 7
        }];
    }

    return [];
}

/**
 * Core scheduled sync logic (shared between scheduled and test functions)
 */
async function runScheduledMetaSync() {
    const startTime = Date.now();
    const resultsCount = [];
    let totalApiCalls = 0;
    let totalAccountsChecked = 0;
    let totalAccountsSynced = 0;

    try {
        logger.info(`🚀 [SCHEDULED SYNC] Starting sync at ${new Date().toISOString()}`);

        // Get active users
        const activeUsersQuery = await db.collection('users')
            .where('metaConnected', '==', true)
            .where('isActive', '==', true)
            .get();

        const usersCount = activeUsersQuery.size;
        logger.info(`👥 Found ${usersCount} active users with Meta connection`);

        if (usersCount === 0) {
            logger.warn('⚠️  No active users found for Meta sync');
            return {
                usersCount: 0,
                accountsChecked: 0,
                accountsSynced: 0,
                apiCalls: 0,
                duration: Date.now() - startTime,
                results: []
            };
        }

        // For each user
        for (const userDoc of activeUsersQuery.docs) {
            const userId = userDoc.id;

            try {
                logger.info(`\n👤 Processing user: ${userId}`);

                // Get all ad accounts
                const allAccounts = await getUserAdAccounts(userId);
                totalAccountsChecked += allAccounts.length;

                if (allAccounts.length === 0) {
                    logger.warn(`⚠️  User ${userId}: No ad accounts found`);
                    continue;
                }

                logger.info(`📋 User ${userId}: Found ${allAccounts.length} total accounts`);

                // Smart detection: Find accounts with recent activity
                const activeAccounts = await getAccountsWithRecentActivity(userId, allAccounts);
                totalAccountsSynced += activeAccounts.length;

                if (activeAccounts.length === 0) {
                    logger.info(`⏭️  User ${userId}: No accounts with recent activity (skipping)`);
                    continue;
                }

                logger.info(`🎯 User ${userId}: Syncing ${activeAccounts.length} active accounts`);

                // Sync each active account
                for (const account of activeAccounts) {
                    try {
                        const result = await syncMetaAccount(userId, account);

                        totalApiCalls += (result.apiCalls || 0);
                        resultsCount.push({
                            userId,
                            accountId: account.id,
                            accountName: account.name,
                            success: true,
                            apiCalls: result.apiCalls,
                            recentSpend: account.recentSpend,
                            recentImpressions: account.recentImpressions
                        });

                        logger.info(`✅ Account synced: ${account.name} (${result.apiCalls} calls)`);

                        // Delay between accounts to avoid rate limits
                        await new Promise(resolve => setTimeout(resolve, 1000));

                    } catch (accountError) {
                        logger.error(`❌ Account ${account.name} failed: ${accountError.message}`);

                        await db.collection('syncErrors').add({
                            timestamp: admin.firestore.FieldValue.serverTimestamp(),
                            userId,
                            accountId: account.id,
                            accountName: account.name,
                            error: accountError.message,
                            stack: accountError.stack,
                            source: 'scheduled_smart_sync'
                        });

                        resultsCount.push({
                            userId,
                            accountId: account.id,
                            accountName: account.name,
                            success: false,
                            error: accountError.message
                        });
                    }
                }

            } catch (userError) {
                logger.error(`❌ User ${userId} processing failed: ${userError.message}`);

                await db.collection('syncErrors').add({
                    timestamp: admin.firestore.FieldValue.serverTimestamp(),
                    userId,
                    error: userError.message,
                    stack: userError.stack,
                    source: 'scheduled_smart_sync'
                });
            }
        }

        const duration = Date.now() - startTime;

        // Save statistics
        await db.collection('syncStats').add({
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            usersCount,
            accountsChecked: totalAccountsChecked,
            accountsSynced: totalAccountsSynced,
            apiCalls: totalApiCalls,
            duration,
            source: 'scheduled_smart_sync',
            results: resultsCount
        });

        logger.info(`\n✅ [SYNC COMPLETE]`);
        logger.info(`   Users processed: ${usersCount}`);
        logger.info(`   Accounts checked: ${totalAccountsChecked}`);
        logger.info(`   Accounts synced: ${totalAccountsSynced}`);
        logger.info(`   API calls: ${totalApiCalls}`);
        logger.info(`   Duration: ${(duration / 1000).toFixed(1)}s`);

        return {
            usersCount,
            accountsChecked: totalAccountsChecked,
            accountsSynced: totalAccountsSynced,
            apiCalls: totalApiCalls,
            duration,
            results: resultsCount
        };

    } catch (error) {
        logger.error(`❌ [SYNC FAILED] ${error.message}`);
        throw error;
    }
}

/**
 * Legacy function for backward compatibility
 */
async function syncMetaData(userId, options = {}) {
    const { fullAnalysis = true, forceRefresh = true } = options;

    try {
        const allAccounts = await getUserAdAccounts(userId);

        if (allAccounts.length === 0) {
            throw new Error(`No Meta Ad Accounts found for user ${userId}`);
        }

        // Use first account as default
        const account = allAccounts[0];
        const result = await syncMetaAccount(userId, account);

        return result;

    } catch (error) {
        logger.error(`❌ [SYNC] User ${userId} failed:`, { error: error.message });
        throw error;
    }
}

exports.syncMetaData = syncMetaData;

// ... (keep all other existing exports: queueMetaSync, syncMetaDataTask, scheduledMetaSyncDaily, etc.)

/**
 * Queue Meta data sync (event-driven)
 * Called when user opens dashboard or manually triggers sync
 */
exports.queueMetaSync = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        // Check if user has Meta connected
        const userDoc = await db.collection('users').doc(userId).get();
        const userData = userDoc.data();

        if (!userData?.metaConnected) {
            return { queued: false, reason: 'Not connected' };
        }

        if (!userData?.metaTokenValid) {
            return { queued: false, reason: 'Token invalid - reconnection required' };
        }

        // Check last sync time (don't spam)
        const lastSync = userData.metaLastSync?.toDate();
        const hoursSinceSync = lastSync ? (Date.now() - lastSync.getTime()) / 3600000 : 999;

        if (hoursSinceSync < 1) {
            return {
                queued: false,
                reason: 'Synced recently',
                lastSync: lastSync.toISOString()
            };
        }

        // Queue task for async processing
        const { getFunctions } = require('firebase-admin/functions');
        const queue = getFunctions().taskQueue('syncMetaDataTask', 'us-central1');

        await queue.enqueue({ userId });

        logger.info('Meta sync queued', { userId });

        return {
            queued: true,
            message: 'Sync queued successfully'
        };

    } catch (error) {
        logger.error('Queue Meta sync failed', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Task handler: Actually fetch Meta data (Legacy)
 */
exports.syncMetaDataTask = onTaskDispatched(
    {
        retryConfig: {
            maxAttempts: 3,
            minBackoffSeconds: 60
        },
        rateLimits: {
            maxConcurrentDispatches: 10
        }
    },
    async (request) => {
        const { userId } = request.data;

        try {
            logger.info('Starting Meta sync', { userId });

            const userDoc = await db.collection('users').doc(userId).get();
            const userData = userDoc.data();
            const adAccountId = userData?.metaAdAccountId;

            if (!adAccountId) {
                throw new Error('No ad account ID found');
            }

            // Fetch different endpoints (legitimate usage pattern)
            const dateRange = {
                since: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                until: new Date().toISOString().split('T')[0]
            };

            const [campaigns, insights, ads] = await Promise.all([
                fetchCampaigns(userId, adAccountId).catch(err => {
                    logger.warn('Campaigns fetch failed', { userId, error: err.message });
                    return [];
                }),
                fetchInsights(userId, adAccountId, dateRange, {
                    fields: 'spend,impressions,clicks,ctr,cpc',
                    level: 'campaign'
                }).catch(err => {
                    logger.warn('Insights fetch failed', { userId, error: err.message });
                    return [];
                }),
                fetchAds(userId, adAccountId, { limit: 10 }).catch(err => {
                    logger.warn('Ads fetch failed', { userId, error: err.message });
                    return [];
                })
            ]);

            // Calculate totals
            const totalSpend = insights.reduce((sum, item) => sum + parseFloat(item.spend || 0), 0);
            const totalImpressions = insights.reduce((sum, item) => sum + parseInt(item.impressions || 0), 0);

            // Save normalized data to Firestore (not raw API response)
            await db.collection('users').doc(userId).update({
                metaLastSync: admin.firestore.Timestamp.now(),
                'metaData.campaignCount': campaigns.length,
                'metaData.adCount': ads.length,
                'metaData.totalSpend': totalSpend,
                'metaData.totalImpressions': totalImpressions,
                'metaData.lastUpdated': admin.firestore.Timestamp.now()
            });

            logger.info('Meta sync completed', {
                userId,
                campaigns: campaigns.length,
                insights: insights.length,
                ads: ads.length,
                totalSpend
            });

        } catch (error) {
            logger.error('Meta sync failed', { userId, error: error.message });
            throw error;
        }
    }
);

/**
 * Hourly scheduled sync for Meta App Review
 * Runs every hour to generate consistent API usage
 */
exports.scheduledMetaSync6Hours = onSchedule('every 6 hours', async (event) => {
    logger.info('🚀 [6-HOUR SYNC] Starting scheduled Meta sync');
    try {
        const result = await runScheduledMetaSync();
        logger.info('✅ [6-HOUR SYNC] Complete', {
            apiCalls: result.apiCalls,
            accountsSynced: result.accountsSynced,
            duration: result.duration
        });
        return result;
    } catch (error) {
        logger.error('❌ [6-HOUR SYNC] Failed', { error: error.message });
        throw error;
    }
});

/**
 * Fetch Meta insights (callable function for frontend)
 */
exports.fetchMetaInsights = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { adAccountId, dateRange, options } = request.data;

    if (!adAccountId || !dateRange) {
        throw new HttpsError('invalid-argument', 'adAccountId and dateRange required');
    }

    try {
        const insights = await fetchInsights(userId, adAccountId, dateRange, options);
        return { insights };
    } catch (error) {
        logger.error('Fetch insights failed', { userId, error: error.message });

        if (error.message.includes('needs to reconnect')) {
            throw new HttpsError('permission-denied', 'Token invalid - please reconnect your Meta account');
        }

        throw new HttpsError('internal', error.message);
    }
});

/**
 * Fetch Meta campaigns (callable function for frontend)
 */
exports.fetchMetaCampaigns = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { adAccountId } = request.data;

    if (!adAccountId) {
        throw new HttpsError('invalid-argument', 'adAccountId required');
    }

    try {
        const campaigns = await fetchCampaigns(userId, adAccountId);
        return { campaigns };
    } catch (error) {
        logger.error('Fetch campaigns failed', { userId, error: error.message });

        if (error.message.includes('needs to reconnect')) {
            throw new HttpsError('permission-denied', 'Token invalid - please reconnect your Meta account');
        }

        throw new HttpsError('internal', error.message);
    }
});

/**
 * Disconnect Meta account
 */
exports.disconnectMeta = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        const { deleteMetaToken } = require('./modules/meta/tokenManager');
        await deleteMetaToken(userId);

        logger.info('Meta account disconnected', { userId });

        return { success: true };
    } catch (error) {
        logger.error('Disconnect Meta failed', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Get Meta sync statistics (Admin only)
 */
exports.getMetaSyncStats = onCall(async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    try {
        // Check admin permissions
        const userDoc = await db.collection('users').doc(userId).get();
        const userData = userDoc.data();

        // Allow if admin OR if checking own stats
        const isAdmin = userData?.tier === 'ADVANCED' || userData?.email === 'paulsrubenis@gmail.com';

        if (!isAdmin) {
            throw new HttpsError('permission-denied', 'Admin access required');
        }

        const now = Date.now();
        const ONE_DAY = 24 * 60 * 60 * 1000;
        const todayDate = new Date().toISOString().split('T')[0];

        logger.info('Fetching Meta sync stats', { userId });

        // Helper to get date string X days ago
        const getDateString = (daysAgo) => {
            return new Date(now - daysAgo * ONE_DAY).toISOString().split('T')[0];
        };

        // Fetch stats in parallel with precise date ranges
        const [stats24h, stats7d, stats30d, globalStats24h, globalStats7d, globalStats30d] = await Promise.all([
            // Sync Stats (Background Jobs)
            db.collection('syncStats')
                .where('timestamp', '>=', admin.firestore.Timestamp.fromMillis(now - ONE_DAY))
                .get(),
            db.collection('syncStats')
                .where('timestamp', '>=', admin.firestore.Timestamp.fromMillis(now - 7 * ONE_DAY))
                .get(),
            db.collection('syncStats')
                .where('timestamp', '>=', admin.firestore.Timestamp.fromMillis(now - 30 * ONE_DAY))
                .get(),

            // Global Stats (Actual API Calls) with Date Ranges
            db.collection('metaStatsGlobal')
                .where(admin.firestore.FieldPath.documentId(), '>=', getDateString(1))
                .where(admin.firestore.FieldPath.documentId(), '<=', todayDate)
                .get(),
            db.collection('metaStatsGlobal')
                .where(admin.firestore.FieldPath.documentId(), '>=', getDateString(7))
                .where(admin.firestore.FieldPath.documentId(), '<=', todayDate)
                .get(),
            db.collection('metaStatsGlobal')
                .where(admin.firestore.FieldPath.documentId(), '>=', getDateString(30))
                .where(admin.firestore.FieldPath.documentId(), '<=', todayDate)
                .get()
        ]);

        // Calculate totals
        const calculateGlobalCalls = (snapshot) =>
            snapshot.docs.reduce((sum, doc) => sum + (doc.data().successCalls || 0) + (doc.data().errorCalls || 0), 0);

        const calculate = (snapshot, globalSnapshot, label) => {
            const syncStats = {
                syncs: snapshot.size,
                estimatedSyncCalls: snapshot.docs.reduce((sum, doc) => sum + (doc.data().apiCalls || 0), 0),
                accountsSynced: snapshot.docs.reduce((sum, doc) => sum + (doc.data().accountsSynced || 0), 0),
                avgDuration: snapshot.size > 0
                    ? snapshot.docs.reduce((sum, doc) => sum + (doc.data().duration || 0), 0) / snapshot.size
                    : 0
            };

            // TRUE total from individual tracker
            const realTotalCalls = calculateGlobalCalls(globalSnapshot);

            // Debug log to see the discrepancy
            logger.info(`Stats [${label}]: SyncEst=${syncStats.estimatedSyncCalls}, RealTotal=${realTotalCalls}`);

            return {
                ...syncStats,
                // Always favor the REAL tracked calls (globalStats)
                // If realTotalCalls is 0, fallback to scheduled estimate (only if we suspect tracking failure)
                // But generally trusting globalStats is safer as it includes manual calls.
                apiCalls: Math.max(realTotalCalls, syncStats.estimatedSyncCalls)
                // We keep Math.max for now just in case tracking fails completely, 
                // but logging will help us debug if they diverge significantly.
                // Ideally this should just be: realTotalCalls
            };
        };

        // Calculate final stats
        // We use the global stats as the primary source of truth for API volume
        const last24h = calculate(stats24h, globalStats24h, '24h');
        const last7d = calculate(stats7d, globalStats7d, '7d');
        const last30d = calculate(stats30d, globalStats30d, '30d');

        // Override apiCalls logic: STRICTLY use global stats if they exist
        if (globalStats24h.size > 0) last24h.apiCalls = calculateGlobalCalls(globalStats24h);
        if (globalStats7d.size > 0) last7d.apiCalls = calculateGlobalCalls(globalStats7d);
        if (globalStats30d.size > 0) last30d.apiCalls = calculateGlobalCalls(globalStats30d);

        // Get recent syncs (last 20)
        const recentSnapshot = await db.collection('syncStats')
            .orderBy('timestamp', 'desc')
            .limit(20)
            .get();

        const recentSyncs = recentSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                timestamp: data.timestamp.toDate().toISOString(),
                apiCalls: data.apiCalls || 0,
                accountsSynced: data.accountsSynced || 0,
                duration: data.duration || 0,
                usersCount: data.usersCount || 0,
                success: data.results?.every(r => r.success) ?? true,
                source: data.source || 'unknown'
            };
        });

        // Calculate next sync time (next hour mark: 0 * * * *)
        // Calculate next sync time (next 6-hour interval approximately)
        const nextSync = new Date();
        nextSync.setHours(nextSync.getHours() + 6);
        nextSync.setMinutes(0, 0, 0);

        // Get last sync
        const lastSync = recentSyncs.length > 0 ? recentSyncs[0] : null;

        // Determine status
        let status = 'unknown';
        if (lastSync) {
            const lastSyncTime = new Date(lastSync.timestamp);
            const timeSinceLastSync = now - lastSyncTime.getTime();

            if (timeSinceLastSync < 7 * 60 * 60 * 1000) { // Less than 7 hours (for 6-hour schedule + buffer)
                status = lastSync.success ? 'active' : 'error';
            } else {
                status = 'stale'; // No sync in 7+ hours
            }
        }

        logger.info('Meta sync stats retrieved', {
            userId,
            last24h: last24h.apiCalls,
            last7d: last7d.apiCalls,
            status
        });

        return {
            last24h,
            last7d,
            last30d,
            recentSyncs,
            lastSync: lastSync?.timestamp || null,
            nextSync: nextSync.toISOString(),
            status,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        logger.error('Get sync stats failed', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Test endpoint to verify Meta API calls are working
 * Use this to manually verify Meta sees our API calls
 */
exports.testMetaApiCall = onCall(async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError('unauthenticated', 'Login required');

    try {
        const userDoc = await db.collection('users').doc(userId).get();
        const userData = userDoc.data();
        const rawAdAccountId = userData?.metaAdAccountId;

        if (!rawAdAccountId) {
            throw new HttpsError('failed-precondition', 'No ad account configured');
        }

        const adAccountId = normalizeAdAccountId(rawAdAccountId);
        const token = await getMetaToken(userId);

        // Log the test call
        logger.info('🧪 TEST_META_CALL', {
            userId,
            adAccountId,
            endpoint: `/${adAccountId}/insights`,
            timestamp: new Date().toISOString()
        });

        // Make a simple API call
        const url = `https://graph.facebook.com/v21.0/${adAccountId}/insights?` +
            new URLSearchParams({
                access_token: token.accessToken,
                date_preset: 'today',
                fields: 'spend,impressions'
            });

        const response = await fetch(url);
        const data = await response.json();

        // Track this call
        if (response.ok && !data.error) {
            const headersObj = response.headers ? Object.fromEntries(response.headers.entries()) : null;
            await trackMetaSuccess(userId, 1, headersObj);
        } else {
            await trackMetaError(userId);
        }

        logger.info('🧪 TEST_META_CALL_RESULT', {
            success: !data.error,
            hasData: !!data.data,
            error: data.error?.message || null
        });

        return {
            success: !data.error,
            adAccountId,
            data: data.data || null,
            error: data.error?.message || null,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        logger.error('🧪 TEST_META_CALL_ERROR', { userId, error: error.message });
        throw new HttpsError('internal', error.message);
    }
});

// Export the smart sync runner for use in index.js
exports.runScheduledMetaSync = runScheduledMetaSync;