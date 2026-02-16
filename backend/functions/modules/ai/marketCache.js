// backend/functions/modules/ai/marketCache.js
// Simple in-memory cache for market research (daily TTL)

const cache = new Map();
const logger = require("firebase-functions/logger");

/**
 * Generate cache key for market research
 * @param {string} industry 
 * @param {string} region 
 * @returns {string}
 */
function generateMarketCacheKey(industry, region = 'Global') {
    const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return `market_${industry}_${region}_${date}`.toLowerCase().replace(/\s+/g, '_');
}

/**
 * Get cached market research
 * @param {string} industry 
 * @param {string} region 
 * @returns {string|null}
 */
function getCachedMarketResearch(industry, region = 'Global') {
    const key = generateMarketCacheKey(industry, region);
    const cached = cache.get(key);

    if (cached) {
        logger.info("marketCache.hit", { industry, region, key });
        return cached.data;
    }

    logger.info("marketCache.miss", { industry, region, key });
    return null;
}

/**
 * Store market research in cache
 * @param {string} industry 
 * @param {string} region 
 * @param {string} data 
 */
function setCachedMarketResearch(industry, region = 'Global', data) {
    const key = generateMarketCacheKey(industry, region);
    cache.set(key, {
        data,
        timestamp: Date.now()
    });

    logger.info("marketCache.set", { industry, region, key, dataLength: data.length });

    // Clean old entries (older than 2 days)
    const twoDaysAgo = Date.now() - (2 * 24 * 60 * 60 * 1000);
    for (const [k, v] of cache.entries()) {
        if (v.timestamp < twoDaysAgo) {
            cache.delete(k);
            logger.info("marketCache.cleanup", { key: k });
        }
    }
}

/**
 * Clear all cache (for testing)
 */
function clearMarketCache() {
    cache.clear();
    logger.info("marketCache.cleared");
}

module.exports = {
    getCachedMarketResearch,
    setCachedMarketResearch,
    clearMarketCache
};
