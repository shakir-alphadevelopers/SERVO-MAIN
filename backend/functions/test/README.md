# Testing Two-Step Deep Insights System

## Prerequisites

1. **Set GEMINI_API_KEY**:
   ```bash
   # In backend/.env file
   GEMINI_API_KEY=your_api_key_here
   ```

2. **Install dependencies** (if testing locally):
   ```bash
   cd backend/functions
   npm install
   ```

## Running Tests

### Standalone API Test (No Firebase)
```bash
cd backend/functions
node test/testMarketResearchStandalone.js
```

This will test:
- ✅ Market Research with Google Search
- ✅ JSON Generation without Search

### Expected Output
```
🚀 Two-Step Deep Insights - Standalone Tests
============================================================
Time: 2026-01-22T...
============================================================

🧪 TEST: Market Research API Call
============================================================
✅ API Key found
📡 Testing market research for SaaS industry...

✅ Market Research Success!
⏱️  Duration: 8.45s
📝 Response Length: 1847 characters

📄 Research Preview:
------------------------------------------------------------
## SaaS Market Research - North America (2025-2026)

### 1. Market Size & Growth
- Global SaaS market: $195B (2024) → $232B (2025)
- North America: ~45% market share ($104B)
- CAGR: 18.7% (2024-2026)
...
------------------------------------------------------------

🧪 TEST: JSON Generation (Step 2 Simulation)
============================================================
📊 Testing deep insights JSON generation...

✅ JSON Generation Success!
⏱️  Duration: 4.23s
✅ Valid JSON received
📊 Insights Count: 3
💰 Total Spend: €1202.0

🎯 Sample Insight:
------------------------------------------------------------
Title: High CTR Performance Above Industry Average
Type: DRIVER
Confidence: HIGH
vs Industry: above average

============================================================
📋 TEST SUMMARY
============================================================
Market Research (with Search): ✅ PASS
JSON Generation (no Search): ✅ PASS

🎉 ALL TESTS PASSED!
============================================================
```

## Manual Testing via Firebase Emulator

1. **Start emulator**:
   ```bash
   cd backend/functions
   npm run serve
   ```

2. **Call endpoint**:
   ```bash
   curl -X POST http://localhost:5001/YOUR_PROJECT/us-central1/geminiAnalyzeMultiDimension \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -d '{
       "workspaceId": "test-workspace",
       "dimensions": [{
         "csvText": "Campaign,Spend,Leads\nTest,100,10",
         "dimensionType": "Campaign Performance",
         "industry": "SaaS",
         "region": "North America"
       }],
       "language": "ENG"
     }'
   ```

## Code Verification Checklist

✅ **Backend Files Created:**
- `backend/functions/modules/ai/marketCache.js` - Caching layer
- `backend/functions/modules/ai/gemini.js` - Added `conductMarketResearch()`
- `backend/functions/modules/ai/multiDimension.js` - Added `analyzeSingleDimensionWithMarketContext()`

✅ **Functions Exported:**
- `conductMarketResearch` from `gemini.js`
- `analyzeSingleDimensionWithMarketContext` from `multiDimension.js`

✅ **Endpoint Updated:**
- `geminiAnalyzeMultiDimension` now uses market-contextualized analysis

✅ **Caching Implemented:**
- 24-hour TTL for market research
- Cache key: `market_{industry}_{region}_{date}`

## Next Steps

1. **Deploy to Firebase** (when ready):
   ```bash
   firebase deploy --only functions
   ```

2. **Monitor logs**:
   ```bash
   firebase functions:log
   ```

3. **Test in production** with real CSV data

## Troubleshooting

### "Cannot find module 'firebase-functions/logger'"
- This is expected when running outside Firebase environment
- Use standalone test instead: `testMarketResearchStandalone.js`

### "GEMINI_API_KEY not found"
- Set in `backend/.env` file
- Or export: `export GEMINI_API_KEY=your_key`

### Market research fails
- Check API quota
- Verify Search is enabled for your API key
- Falls back gracefully to analysis without market context
