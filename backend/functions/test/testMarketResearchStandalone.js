// backend/functions/test/testMarketResearchStandalone.js
// Standalone test without Firebase dependencies

require('dotenv').config({ path: '../../.env' });

// Mock logger for standalone testing
const logger = {
    info: (...args) => console.log('[INFO]', ...args),
    warn: (...args) => console.warn('[WARN]', ...args),
    error: (...args) => console.error('[ERROR]', ...args)
};

// Mock Firebase logger globally
global.logger = logger;

// Sample CSV data
const sampleCsv = `Campaign name,Ad set name,Ad name,Amount spent (EUR),Leads,Clicks (all),Impressions,CTR (all),CPC (all) (EUR),CPM (cost per 1,000 impressions) (EUR)
SaaS Product Launch,Audience A,Creative 1,245.50,12,450,15000,3.00,0.55,16.37
SaaS Product Launch,Audience A,Creative 2,189.30,8,320,12000,2.67,0.59,15.78
SaaS Product Launch,Audience B,Creative 1,312.80,18,580,18500,3.14,0.54,16.91`;

async function testMarketResearchAPI() {
    console.log('\n🧪 TEST: Market Research API Call\n');
    console.log('='.repeat(60));

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error('❌ GEMINI_API_KEY not found in environment');
        console.log('Please set GEMINI_API_KEY in backend/.env file');
        return false;
    }

    console.log('✅ API Key found');
    console.log('📡 Testing market research for SaaS industry...\n');

    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`;

        const prompt = `You are a market intelligence analyst. Conduct brief market research for SaaS industry in North America.

Provide:
1. Market size and growth rate
2. Top 3 competitors
3. Key trends for 2025-2026
4. Average customer acquisition costs

Keep response under 500 words.`;

        const body = {
            contents: [{
                role: "user",
                parts: [{ text: prompt }]
            }],
            tools: [{ googleSearch: {} }],
            generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 2048
            }
        };

        const startTime = Date.now();
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const duration = Date.now() - startTime;

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API Error (${response.status}):`, errorText.substring(0, 200));
            return false;
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('\n') || '';

        console.log('✅ Market Research Success!');
        console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s`);
        console.log(`📝 Response Length: ${text.length} characters`);
        console.log('\n📄 Research Preview:');
        console.log('-'.repeat(60));
        console.log(text.substring(0, 400) + '...');
        console.log('-'.repeat(60));

        return true;

    } catch (error) {
        console.error('❌ Test Failed:', error.message);
        return false;
    }
}

async function testJSONGeneration() {
    console.log('\n🧪 TEST: JSON Generation (Step 2 Simulation)\n');
    console.log('='.repeat(60));

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error('❌ GEMINI_API_KEY not found');
        return false;
    }

    console.log('📊 Testing deep insights JSON generation...\n');

    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`;

        const prompt = `Analyze this CSV data and return ONLY valid JSON:

${sampleCsv}

Return format:
{
  "deepInsights": [
    {
      "title": "string",
      "insightType": "DRIVER",
      "observation": "string",
      "confidence": "HIGH",
      "vsIndustry": "above average"
    }
  ],
  "keyMetrics": {
    "spend": 1202.0,
    "conversions": 56
  }
}

Output ONLY the JSON, no markdown.`;

        const body = {
            contents: [{
                role: "user",
                parts: [{ text: prompt }]
            }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 2048,
                responseMimeType: "application/json"
            }
        };

        const startTime = Date.now();
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const duration = Date.now() - startTime;

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`❌ API Error (${response.status}):`, errorText.substring(0, 200));
            return false;
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text).join('\n') || '';

        console.log('✅ JSON Generation Success!');
        console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s`);

        // Try to parse JSON
        try {
            const parsed = JSON.parse(text);
            console.log('✅ Valid JSON received');
            console.log(`📊 Insights Count: ${parsed.deepInsights?.length || 0}`);
            console.log(`💰 Total Spend: €${parsed.keyMetrics?.spend || 0}`);

            if (parsed.deepInsights && parsed.deepInsights.length > 0) {
                console.log('\n🎯 Sample Insight:');
                console.log('-'.repeat(60));
                const insight = parsed.deepInsights[0];
                console.log(`Title: ${insight.title}`);
                console.log(`Type: ${insight.insightType}`);
                console.log(`Confidence: ${insight.confidence}`);
                console.log(`vs Industry: ${insight.vsIndustry || 'N/A'}`);
            }

            return true;
        } catch (parseError) {
            console.error('❌ JSON Parse Error:', parseError.message);
            console.log('Raw response:', text.substring(0, 200));
            return false;
        }

    } catch (error) {
        console.error('❌ Test Failed:', error.message);
        return false;
    }
}

async function runTests() {
    console.log('\n🚀 Two-Step Deep Insights - Standalone Tests');
    console.log('='.repeat(60));
    console.log(`Time: ${new Date().toISOString()}`);
    console.log('='.repeat(60));

    const results = {
        marketResearch: false,
        jsonGeneration: false
    };

    // Test 1: Market Research with Search
    results.marketResearch = await testMarketResearchAPI();

    // Wait a bit between tests
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test 2: JSON Generation
    results.jsonGeneration = await testJSONGeneration();

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('📋 TEST SUMMARY');
    console.log('='.repeat(60));
    console.log(`Market Research (with Search): ${results.marketResearch ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`JSON Generation (no Search): ${results.jsonGeneration ? '✅ PASS' : '❌ FAIL'}`);

    const allPassed = Object.values(results).every(r => r === true);
    console.log('\n' + (allPassed ? '🎉 ALL TESTS PASSED!' : '⚠️  SOME TESTS FAILED'));
    console.log('='.repeat(60) + '\n');

    process.exit(allPassed ? 0 : 1);
}

// Run tests
runTests().catch(error => {
    console.error('\n💥 Test Suite Crashed:', error);
    process.exit(1);
});
