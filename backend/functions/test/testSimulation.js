// Mock admin before requiring simulation
const admin = require('firebase-admin');
if (!admin.apps.length) {
    admin.initializeApp();
}

// Mock credits module
const creditsMock = {
    consumeCredit: async () => { console.log('💳 Credits consumed (MOCKED)'); return true; }
};
require.cache[require.resolve('../modules/shared/credits')] = {
    exports: creditsMock
};

// Mock helpers module (Cleaned up after test)
// const helpersMock = require('../modules/ai/helpers');
// helpersMock.geminiApiKey = { value: () => "TEST_KEY_REMOVED" };

const { geminiSimulate } = require('../modules/ai/simulation');

// Mock request and response
const req = {
    method: 'POST',
    headers: { 'x-request-id': 'test-req-123' },
    body: {
        uid: 'test-user',
        workspaceId: 'test-workspace',
        language: 'ENG',
        inputs: {
            product: 'Organic Coffee',
            location: 'Latvia',
            businessType: 'E-commerce',
            goal: 'Sales',
            urgency: 'Balanced',
            customerProfile: 'Health conscious millennials',
            offer: 'Free shipping',
            avgPrice: '25.00',
            budget: 1000,
            expectedResults: '50 sales',
            experience: 'No'
        }
    }
};

const res = {
    set: (key, val) => console.log(`SET HEADER: ${key}=${val}`),
    setHeader: (key, val) => console.log(`SET HEADER: ${key}=${val}`),
    status: (code) => {
        console.log(`\n✅ STATUS: ${code}`);
        return {
            json: (data) => {
                if (data.error) {
                    console.error('❌ ERROR:', data.error);
                } else {
                    console.log('✅ SUCCESS! Response received.');
                    // console.log('DATA SAMPLE:', JSON.stringify(data, null, 2).substring(0, 500) + '...');
                    console.log('SUMMARY:', data.executive_summary?.headline);
                }
            },
            send: (msg) => console.log('SEND:', msg)
        };
    }
};

async function runTest() {
    console.log('🚀 Starting Simulation Endpoint Test...');
    try {
        await geminiSimulate(req, res);
    } catch (error) {
        console.error('❌ TEST FAILED:', error);
    }
}

runTest();
