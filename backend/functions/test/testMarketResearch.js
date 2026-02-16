// backend/functions/test/testMarketResearch.js
// Test script for two-step Deep Insights with Market Research

const { conductMarketResearch } = require('../modules/ai/gemini');
const { analyzeSingleDimensionWithMarketContext } = require('../modules/ai/multiDimension');
const { getCachedMarketResearch, clearMarketCache } = require('../modules/ai/marketCache');

// Sample CSV data (Meta Ads export format)
const sampleCsv = `Campaign name,Ad set name,Ad name,Amount spent (EUR),Leads,Clicks (all),Impressions,CTR (all),CPC (all) (EUR),CPM (cost per 1,000 impressions) (EUR)
SaaS Product Launch,Audience A,Creative 1,245.50,12,450,15000,3.00,0.55,16.37
SaaS Product Launch,Audience A,Creative 2,189.30,8,320,12000,2.67,0.59,15.78
SaaS Product Launch,Audience B,Creative 1,312.80,18,580,18500,3.14,0.54,16.91
E-commerce Store,Retargeting,Product Ad 1,156.20,25,890,22000,4.05,0.18,7.10
E-commerce Store,Cold Traffic,Product Ad 2,298.40,15,670,25000,2.68,0.45,11.94`;

async function testMarketResearch() {
    console.log('\n🧪 TEST 1: Market Research Function\n');
    console.log('='.repeat(60));

    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            throw new Error('GEMINI_API_KEY not set in environment');
        }

        console.log('📊 Testing market research for SaaS industry...\n');

        const startTime = Date.now();
        const research = await conductMarketResearch({
            apiKey,
            industry: 'SaaS',
            region: 'North America',
            company: 'Test SaaS Company'
        });
        const duration = Date.now() - startTime;

        console.log('✅ Market Research Success!');
        console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s`);
        console.log(`📝 Research Length: ${research.length} characters`);
        console.log('\n📄 Research Preview (first 500 chars):');
        console.log('-'.repeat(60));
        console.log(research.substring(0, 500) + '...');
        console.log('-'.repeat(60));

        return research;

    } catch (error) {
        console.error('❌ Market Research Failed:', error.message);
        throw error;
    }
}

async function testCaching() {
    console.log('\n🧪 TEST 2: Cache Functionality\n');
    console.log('='.repeat(60));

    try {
        // Clear cache first
        clearMarketCache();
        console.log('🗑️  Cache cleared\n');

        const apiKey = process.env.GEMINI_API_KEY;

        // First call - should hit API
        console.log('📡 First call (should hit API)...');
        const start1 = Date.now();
        await conductMarketResearch({
            apiKey,
            industry: 'E-commerce',
            region: 'Global'
        });
        const duration1 = Date.now() - start1;
        console.log(`✅ First call completed in ${(duration1 / 1000).toFixed(2)}s\n`);

        // Second call - should use cache
        console.log('💾 Second call (should use cache)...');
        const start2 = Date.now();
        const cached = getCachedMarketResearch('E-commerce', 'Global');
        const duration2 = Date.now() - start2;

        if (cached) {
            console.log(`✅ Cache HIT! Retrieved in ${duration2}ms`);
            console.log(`📊 Cache speedup: ${((duration1 - duration2) / duration1 * 100).toFixed(1)}% faster`);
        } else {
            console.log('❌ Cache MISS - unexpected!');
        }

    } catch (error) {
        console.error('❌ Cache Test Failed:', error.message);
        throw error;
    }
}

async function testFullAnalysis() {
    console.log('\n🧪 TEST 3: Full Two-Step Analysis\n');
    console.log('='.repeat(60));

    try {
        const apiKey = process.env.GEMINI_API_KEY;

        console.log('🔍 Running full analysis with market context...\n');

        const startTime = Date.now();
        const result = await analyzeSingleDimensionWithMarketContext({
            apiKey,
            csvText: sampleCsv,
            dimensionType: 'Campaign Performance',
            maxRows: 100,
            language: 'ENG',
            industry: 'SaaS',
            region: 'North America'
        });
        const duration = Date.now() - startTime;

        console.log('✅ Analysis Complete!');
        console.log(`⏱️  Total Duration: ${(duration / 1000).toFixed(2)}s`);
        console.log('\n📊 Results Summary:');
        console.log('-'.repeat(60));
        console.log(`Dimension Type: ${result.dimensionType}`);
        console.log(`Total Rows: ${result.totalRows}`);
        console.log(`Used Rows: ${result.usedRows}`);
        console.log(`\nKey Metrics:`);
        console.log(`  - Spend: €${result.keyMetrics?.spend || 0}`);
        console.log(`  - Conversions: ${result.keyMetrics?.conversions || 0}`);
        console.log(`  - Clicks: ${result.keyMetrics?.clicks || 0}`);
        console.log(`  - CTR: ${result.keyMetrics?.ctr || 0}%`);
        console.log(`\nDeep Insights: ${result.deepInsights?.length || 0} insights generated`);

        if (result.deepInsights && result.deepInsights.length > 0) {
            console.log('\n🎯 Sample Insight:');
            console.log('-'.repeat(60));
            const insight = result.deepInsights[0];
            console.log(`Title: ${insight.title}`);
            console.log(`Type: ${insight.insightType}`);
            console.log(`Confidence: ${insight.confidence}`);
            console.log(`vs Industry: ${insight.vsIndustry || 'N/A'}`);
            console.log(`Observation: ${insight.observation?.substring(0, 150)}...`);
        }

        console.log('\n🌍 Market Context:');
        console.log('-'.repeat(60));
        console.log(`Industry: ${result.marketContext?.industry}`);
        console.log(`Region: ${result.marketContext?.region}`);
        console.log(`Research Available: ${result.marketContext?.researchAvailable ? 'Yes ✅' : 'No ❌'}`);

        return result;

    } catch (error) {
        console.error('❌ Full Analysis Failed:', error.message);
        console.error('Stack:', error.stack);
        throw error;
    }
}

async function runAllTests() {
    console.log('\n🚀 Starting Two-Step Deep Insights Tests');
    console.log('='.repeat(60));
    console.log(`Time: ${new Date().toISOString()}`);
    console.log('='.repeat(60));

    const results = {
        marketResearch: false,
        caching: false,
        fullAnalysis: false
    };

    try {
        // Test 1: Market Research
        await testMarketResearch();
        results.marketResearch = true;

        // Test 2: Caching
        await testCaching();
        results.caching = true;

        // Test 3: Full Analysis
        await testFullAnalysis();
        results.fullAnalysis = true;

        // Summary
        console.log('\n' + '='.repeat(60));
        console.log('📋 TEST SUMMARY');
        console.log('='.repeat(60));
        console.log(`Market Research: ${results.marketResearch ? '✅ PASS' : '❌ FAIL'}`);
        console.log(`Caching: ${results.caching ? '✅ PASS' : '❌ FAIL'}`);
        console.log(`Full Analysis: ${results.fullAnalysis ? '✅ PASS' : '❌ FAIL'}`);

        const allPassed = Object.values(results).every(r => r === true);
        console.log('\n' + (allPassed ? '🎉 ALL TESTS PASSED!' : '⚠️  SOME TESTS FAILED'));
        console.log('='.repeat(60) + '\n');

        process.exit(allPassed ? 0 : 1);

    } catch (error) {
        console.error('\n💥 Test Suite Failed:', error.message);
        console.log('\n' + '='.repeat(60));
        console.log('📋 TEST SUMMARY');
        console.log('='.repeat(60));
        console.log(`Market Research: ${results.marketResearch ? '✅ PASS' : '❌ FAIL'}`);
        console.log(`Caching: ${results.caching ? '✅ PASS' : '❌ FAIL'}`);
        console.log(`Full Analysis: ${results.fullAnalysis ? '✅ PASS' : '❌ FAIL'}`);
        console.log('='.repeat(60) + '\n');
        process.exit(1);
    }
}

// Run tests if called directly
if (require.main === module) {
    runAllTests();
}

module.exports = {
    testMarketResearch,
    testCaching,
    testFullAnalysis,
    runAllTests
};
