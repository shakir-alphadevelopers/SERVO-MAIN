// backend/functions/modules/ai/benchmarks.js
/**
 * Industry Benchmark Management System
 * Handles hardcoded fallbacks and caching for industry metrics
 */

const NodeCache = require('node-cache');
const logger = require("firebase-functions/logger");

// ============================================================================
// CACHE CONFIGURATION
// ============================================================================
const benchmarkCache = new NodeCache({
    stdTTL: 86400,           // 24 hours
    maxKeys: 1000,           // Prevent memory leaks
    checkperiod: 3600,       // Check expired keys every hour
    useClones: false         // Performance optimization
});

// ============================================================================
// HARDCODED FALLBACKS (Safety Net)
// Use these if Search fails or returns low-confidence data
// ============================================================================
const HARDCODED_BENCHMARKS = {
    // E-commerce (High volume, lower CPA)
    'ecommerce': {
        cpa: 25.00,
        ctr: 1.50,
        cpm: 12.00,
        roas: 3.50,
        source: 'Global E-com Avg 2024'
    },
    'fashion': {
        cpa: 20.00,
        ctr: 1.80,
        cpm: 11.00,
        roas: 4.00,
        source: 'Fashion Vertical 2024'
    },

    // Services (Higher CPA, High value)
    'home_services': {
        cpa: 35.00,
        ctr: 1.20,
        cpm: 18.00,
        roas: 5.00,
        source: 'Home Services Avg 2024'
    },
    'legal': {
        cpa: 150.00,
        ctr: 0.90,
        cpm: 25.00,
        roas: 3.00,
        source: 'Legal Vertical 2024'
    },
    'real_estate': {
        cpa: 45.00,
        ctr: 1.10,
        cpm: 16.00,
        roas: 4.00,
        source: 'Real Estate Avg 2024'
    },

    // SaaS / B2B (Highest CPA)
    'saas': {
        cpa: 120.00,
        ctr: 0.80,
        cpm: 35.00,
        roas: 2.50,
        source: 'B2B SaaS Avg 2024'
    },
    'b2b': {
        cpa: 90.00,
        ctr: 0.70,
        cpm: 30.00,
        roas: 3.00,
        source: 'B2B Avg 2024'
    },

    // Eastern Europe specific fallbacks
    'home_services_ee': {
        cpa: 12.00,
        ctr: 1.60,
        cpm: 6.50,
        roas: 6.00,
        source: 'Eastern Europe Home Svc Estimate'
    },
    'ecommerce_ee': {
        cpa: 15.00,
        ctr: 1.90,
        cpm: 5.00,
        roas: 4.50,
        source: 'Eastern Europe E-com Estimate'
    },
    'saas_ee': {
        cpa: 80.00,
        ctr: 0.90,
        cpm: 25.00,
        roas: 3.00,
        source: 'Eastern Europe SaaS Estimate'
    },

    // Western Europe specific
    'home_services_we': {
        cpa: 40.00,
        ctr: 1.30,
        cpm: 20.00,
        roas: 4.50,
        source: 'Western Europe Home Svc Estimate'
    },
    'ecommerce_we': {
        cpa: 28.00,
        ctr: 1.60,
        cpm: 14.00,
        roas: 3.80,
        source: 'Western Europe E-com Estimate'
    },
    'saas_we': {
        cpa: 140.00,
        ctr: 0.75,
        cpm: 40.00,
        roas: 2.80,
        source: 'Western Europe SaaS Estimate'
    },

    // North America specific
    'home_services_na': {
        cpa: 50.00,
        ctr: 1.10,
        cpm: 25.00,
        roas: 4.00,
        source: 'North America Home Svc Estimate'
    },
    'ecommerce_na': {
        cpa: 30.00,
        ctr: 1.55,
        cpm: 15.00,
        roas: 3.70,
        source: 'North America E-com Estimate'
    },
    'saas_na': {
        cpa: 150.00,
        ctr: 0.70,
        cpm: 45.00,
        roas: 2.50,
        source: 'North America SaaS Estimate'
    }
};

const DEFAULT_BENCHMARKS = {
    cpa: 25.00,
    ctr: 1.50,
    cpm: 15.00,
    roas: 3.50,
    source: 'General Global Avg'
};

// ============================================================================
// REGION NORMALIZATION
// ============================================================================

/**
 * Normalize region names to standard codes
 * @param {string} region - Raw region string
 * @returns {string} - Normalized region code (ee/we/na/global)
 */
function normalizeRegion(region) {
    if (!region) return 'global';

    const regionMap = {
        // Eastern Europe
        'latvia': 'ee',
        'lv': 'ee',
        'lithuania': 'ee',
        'lt': 'ee',
        'estonia': 'ee',
        'ee': 'ee',
        'poland': 'ee',
        'pl': 'ee',
        'czech republic': 'ee',
        'cz': 'ee',
        'eastern europe': 'ee',
        'east europe': 'ee',

        // Western Europe
        'germany': 'we',
        'de': 'we',
        'france': 'we',
        'fr': 'we',
        'uk': 'we',
        'gb': 'we',
        'united kingdom': 'we',
        'spain': 'we',
        'es': 'we',
        'italy': 'we',
        'it': 'we',
        'netherlands': 'we',
        'nl': 'we',
        'belgium': 'we',
        'be': 'we',
        'western europe': 'we',
        'west europe': 'we',

        // North America
        'usa': 'na',
        'us': 'na',
        'united states': 'na',
        'canada': 'na',
        'ca': 'na',
        'north america': 'na',
        'america': 'na'
    };

    const normalized = regionMap[region.toLowerCase().trim()];
    return normalized || 'global';
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validate benchmark data quality
 * @param {Object} benchmarks - Raw benchmark data
 * @returns {Object|null} - Validated benchmarks or null
 */
function validateBenchmarks(benchmarks) {
    // Type check
    if (!benchmarks || typeof benchmarks !== 'object') {
        logger.warn("benchmarks.validation_failed", {
            reason: "invalid_type",
            type: typeof benchmarks
        });
        return null;
    }

    // Required fields
    const required = ['cpa', 'ctr', 'cpm', 'roas'];
    const hasAllFields = required.every(field =>
        benchmarks[field] !== undefined &&
        benchmarks[field] !== null &&
        typeof benchmarks[field] === 'number'
    );

    if (!hasAllFields) {
        logger.warn("benchmarks.validation_failed", {
            reason: "missing_fields",
            present: Object.keys(benchmarks).filter(k => required.includes(k)),
            missing: required.filter(k => !benchmarks[k])
        });
        return null;
    }

    // Sanity checks - realistic ranges
    const checks = {
        cpa: benchmarks.cpa > 0 && benchmarks.cpa < 10000,      // CPA: €0-10k
        ctr: benchmarks.ctr > 0 && benchmarks.ctr < 50,         // CTR: 0-50%
        cpm: benchmarks.cpm > 0 && benchmarks.cpm < 500,        // CPM: €0-500
        roas: benchmarks.roas >= 0 && benchmarks.roas < 50      // ROAS: 0-50x
    };

    const failedChecks = Object.entries(checks)
        .filter(([_, passed]) => !passed)
        .map(([field]) => field);

    if (failedChecks.length > 0) {
        logger.warn("benchmarks.validation_failed", {
            reason: "insane_values",
            failedChecks,
            values: {
                cpa: benchmarks.cpa,
                ctr: benchmarks.ctr,
                cpm: benchmarks.cpm,
                roas: benchmarks.roas
            }
        });
        return null;
    }

    // All checks passed
    return {
        cpa: Number(benchmarks.cpa),
        ctr: Number(benchmarks.ctr),
        cpm: Number(benchmarks.cpm),
        roas: Number(benchmarks.roas),
        source: benchmarks.source || 'unknown',
        validated_at: new Date().toISOString()
    };
}

// ============================================================================
// CACHE MANAGEMENT
// ============================================================================

/**
 * Generate cache key
 * @param {string} industry - Industry name
 * @param {string} region - Region name
 * @returns {string} - Cache key
 */
function getCacheKey(industry, region) {
    const normalizedRegion = normalizeRegion(region);
    return `bench:${industry || 'unknown'}:${normalizedRegion}`.toLowerCase();
}

/**
 * Get benchmarks from cache
 * @param {string} industry - Industry name
 * @param {string} region - Region name
 * @returns {Object|null} - Cached benchmarks or null
 */
function getCachedBenchmarks(industry, region) {
    const key = getCacheKey(industry, region);
    const cached = benchmarkCache.get(key);

    if (cached) {
        logger.info("benchmarks.cache_hit", {
            key,
            age: Date.now() - new Date(cached.cached_at || 0).getTime()
        });
        return {
            ...cached,
            _source: 'cache',
            _cache_key: key
        };
    }

    logger.info("benchmarks.cache_miss", { key });
    return null;
}

/**
 * Save benchmarks to cache
 * @param {string} industry - Industry name
 * @param {string} region - Region name
 * @param {Object} data - Benchmark data
 * @returns {boolean} - Success status
 */
function cacheBenchmarks(industry, region, data) {
    const validated = validateBenchmarks(data);

    if (!validated) {
        logger.error("benchmarks.cache_rejected", {
            industry,
            region,
            reason: "validation_failed"
        });
        return false;
    }

    const key = getCacheKey(industry, region);
    const cacheData = {
        ...validated,
        cached_at: new Date().toISOString(),
        industry,
        region: normalizeRegion(region)
    };

    benchmarkCache.set(key, cacheData);
    logger.info("benchmarks.cache_set", {
        key,
        ttl: benchmarkCache.getTtl(key)
    });

    return true;
}

/**
 * Get fallback benchmarks (synchronous)
 * @param {string} industry - Industry name
 * @param {string} region - Region name
 * @returns {Object} - Fallback benchmarks
 */
function getFallbackBenchmarks(industry, region) {
    const normalizedRegion = normalizeRegion(region);

    // Try region-specific first
    if (industry && normalizedRegion !== 'global') {
        const regionKey = `${industry}_${normalizedRegion}`;
        if (HARDCODED_BENCHMARKS[regionKey]) {
            logger.info("benchmarks.fallback_region", {
                industry,
                region: normalizedRegion,
                key: regionKey
            });
            return {
                ...HARDCODED_BENCHMARKS[regionKey],
                _source: 'fallback_region',
                _key: regionKey
            };
        }
    }

    // Try generic industry
    if (industry && HARDCODED_BENCHMARKS[industry]) {
        logger.info("benchmarks.fallback_industry", { industry });
        return {
            ...HARDCODED_BENCHMARKS[industry],
            _source: 'fallback_industry',
            _key: industry
        };
    }

    // Return default
    logger.info("benchmarks.fallback_default", {
        industry: industry || 'unknown',
        region: normalizedRegion
    });
    return {
        ...DEFAULT_BENCHMARKS,
        _source: 'fallback_default'
    };
}

// ============================================================================
// MONITORING & ADMIN
// ============================================================================

/**
 * Get cache statistics
 * @returns {Object} - Cache stats
 */
function getCacheStats() {
    const stats = benchmarkCache.getStats();
    const totalRequests = stats.hits + stats.misses;

    return {
        keys: benchmarkCache.keys().length,
        hits: stats.hits,
        misses: stats.misses,
        hitRate: totalRequests > 0 ? (stats.hits / totalRequests * 100).toFixed(2) + '%' : '0%',
        ksize: stats.ksize,
        vsize: stats.vsize,
        maxKeys: 1000,
        ttl: '24h'
    };
}

/**
 * Clear cache (for admin/debugging)
 */
function clearCache() {
    const keyCount = benchmarkCache.keys().length;
    benchmarkCache.flushAll();
    logger.info("benchmarks.cache_cleared", { keys_removed: keyCount });
    return { cleared: keyCount };
}

/**
 * Warm cache with common industries (call on server start)
 * @returns {Object} - Warming stats
 */
function warmCache() {
    const commonIndustries = [
        'ecommerce',
        'home_services',
        'saas',
        'fashion',
        'b2b'
    ];
    const regions = ['ee', 'we', 'na', 'global'];

    let warmed = 0;
    let failed = 0;

    for (const industry of commonIndustries) {
        for (const region of regions) {
            const benchmarks = getFallbackBenchmarks(industry, region);
            if (benchmarks && cacheBenchmarks(industry, region, benchmarks)) {
                warmed++;
            } else {
                failed++;
            }
        }
    }

    logger.info("benchmarks.cache_warmed", {
        warmed,
        failed,
        total: commonIndustries.length * regions.length
    });

    return { warmed, failed };
}

/**
 * Get all cache keys (for debugging)
 * @returns {Array<string>} - All cache keys
 */
function getCacheKeys() {
    return benchmarkCache.keys();
}

/**
 * Force refresh a specific benchmark (bypasses cache)
 * @param {string} industry - Industry name
 * @param {string} region - Region name
 */
function invalidateBenchmark(industry, region) {
    const key = getCacheKey(industry, region);
    const deleted = benchmarkCache.del(key);

    logger.info("benchmarks.invalidated", {
        key,
        existed: deleted > 0
    });

    return { key, invalidated: deleted > 0 };
}

// ============================================================================
// EXPORTS
// ============================================================================

// ============================================================================
// MARKET RESEARCH (Live Search via Gemini)
// ============================================================================

const { callGeminiWithSearch } = require('./gemini');

/**
 * Conduct comprehensive market research using Google Search
 * Uses 2-step process: Search -> Extract JSON
 * 
 * @param {Object} params - { apiKey, industry, region }
 * @returns {Promise<Object>} Benchmark data + source info
 */
async function conductMarketResearch(params) {
    const { apiKey, industry, region = 'Global' } = params;

    const year = new Date().getFullYear();
    const query = `Facebook Ads ${industry} benchmarks ${region} ${year} ${year - 1} CPA CTR ROAS CPM`;

    // STEP 1: GATHER RAW DATA (Search enabled, NO Schema)
    const searchPrompt = `
You are a Market Research Analyst. Use the Google Search tool to find REAL-TIME 2024/2025 ad performance benchmarks for:
Industry: ${industry}
Region: ${region}

Search Query to use: "${query}"

Instructions:
1. Search for recent reports from credible sources (WordStream, HubSpot, Emplifi, Varos, etc).
2. Report the AVERAGE metrics found for Facebook/Instagram ads.
3. If data is granular (e.g. by country), prioritize ${region}.
4. Provide a text summary with the numbers and sources.
`;

    try {
        logger.info("gemini.marketResearch.step1_search", { industry, region });

        // This now returns { text, model, tier }
        const searchResult = await callGeminiWithSearch(searchPrompt, {
            apiKey,
            enableSearch: true, // STEP 1: SEARCH ON
            temperature: 0.1,
            maxOutputTokens: 2048
        });

        // STEP 2: EXTRACT STRUCTURED JSON (Search disabled, Strict Schema)
        const extractionPrompt = `
Extract benchmark metrics from the text below into strictly formatted JSON.
If a range is given (e.g. "1.5-2.0%"), use the average (1.75).
If a metric is missing, use reasonable defaults or 0.

TEXT TO EXTRACT FROM:
"${searchResult.text}"

REQUIRED JSON FORMAT:
{
  "cpa": <number, cost per acquisition in EUR>,
  "ctr": <number, click through rate % as float e.g. 1.5>,
  "roas": <number>,
  "cpm": <number, cost per mille in EUR>,
  "source": "<source name>",
  "confidence": "<high|medium|low>"
}
`;

        logger.info("gemini.marketResearch.step2_extract");

        const extractResult = await callGeminiWithSearch(extractionPrompt, {
            apiKey,
            enableSearch: false, // STEP 2: SEARCH OFF
            temperature: 0.1,
            maxOutputTokens: 1024,
            responseSchema: {
                "type": "object",
                "properties": {
                    "cpa": { "type": "number" },
                    "ctr": { "type": "number" },
                    "roas": { "type": "number" },
                    "cpm": { "type": "number" },
                    "source": { "type": "string" },
                    "confidence": { "type": "string" }
                },
                "required": ["cpa", "ctr", "roas", "cpm", "source", "confidence"]
            }
        });

        // Parse extracted JSON
        let data = JSON.parse(extractResult.text);

        // Add metadata about the search (queries used)
        if (searchResult.model) {
            data._meta = {
                search_model: searchResult.model,
                search_tier: searchResult.tier
            };
        }

        // Sanity checks
        if (!data.cpa && !data.ctr) {
            logger.warn("gemini.marketResearch.empty_data", { data });
            throw new Error("Extraction returned empty metrics");
        }

        return data;

    } catch (e) {
        logger.error("gemini.marketResearch.error", {
            industry,
            error: e.message
        });
        throw e;
    }
}

module.exports = {
    // Core functions
    getCachedBenchmarks,
    cacheBenchmarks,
    getFallbackBenchmarks,
    validateBenchmarks,
    normalizeRegion,
    // Monitoring
    getCacheStats,
    getCacheKeys,
    // Admin
    clearCache,
    warmCache,
    invalidateBenchmark,
    // Constants (for testing)
    DEFAULT_BENCHMARKS,
    HARDCODED_BENCHMARKS,
    // New
    conductMarketResearch
};