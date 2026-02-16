# AdPilot - AI-Powered Advertising Analytics Platform

Enterprise-grade platform for Meta Ads performance analysis with AI-driven insights.

## 🚀 Quick Start

```bash
# Install dependencies
npm install
cd backend/functions && npm install

# Development
npm run dev

# Deploy
npm run build && npm run deploy
firebase deploy --only functions
```

## 📁 Project Structure

```
AdPilot/
├── src/                    # Frontend (React + TypeScript)
│   ├── components/         # UI components
│   ├── services/           # API services
│   └── utils/              # Helpers
├── backend/
│   └── functions/          # Firebase Cloud Functions
│       ├── modules/
│       │   ├── ai/         # AI analysis endpoints
│       │   ├── billing/    # Stripe integration
│       │   ├── shared/     # Core services
│       │   └── workspaces/ # Workspace management
│       └── index.js        # Function exports
└── firestore.rules         # Security rules
```

## 🔌 API Endpoints

### CSV Analysis

```http
POST /geminiAnalyzeCsv
Authorization: Bearer <firebase-token>
Content-Type: application/json

{
  "workspaceId": "ws_xxx",
  "csvText": "header1,header2\nval1,val2",
  "language": "ENG"
}
```

### Multi-Dimension Analysis

```http
POST /geminiAnalyzeMultiDimension
Authorization: Bearer <firebase-token>

{
  "workspaceId": "ws_xxx",
  "dimensions": [
    { "csvText": "...", "dimensionType": "DEMOGRAPHIC" },
    { "csvText": "...", "dimensionType": "PLACEMENT" }
  ],
  "language": "ENG"
}
```

### Image Analysis

```http
POST /geminiAnalyzeImage
Authorization: Bearer <firebase-token>

{
  "workspaceId": "ws_xxx",
  "imageBase64": "<base64>",
  "mimeType": "image/png"
}
```

## 🛠 Core Services

| Service | Path | Purpose |
|---------|------|---------|
| `authMiddleware` | `shared/authMiddleware.js` | Token verification |
| `csvValidator` | `shared/csvValidator.js` | 9-layer CSV validation |
| `cacheService` | `shared/cacheService.js` | Result caching (24h TTL) |
| `telemetry` | `shared/telemetry.js` | Distributed tracing |
| `historyService` | `shared/historyService.js` | Trend detection |

## 🔐 Security

- Firebase Auth token verification on all endpoints
- Workspace membership checks
- Firestore security rules for RLS
- CORS allowlist (no wildcards)

## 📊 Observability

All requests include:
- `traceId`: Request correlation
- `spanId`: Operation tracking
- Performance metrics (duration, memory)
- Structured JSON logging

## 🧪 Testing

```bash
# Frontend tests
npm test

# Function syntax check
cd backend/functions && node --check index.js
```

## 📝 Environment Variables

```env
# Firebase (automatic in Cloud Functions)
GEMINI_API_KEY=<secret>
STRIPE_SECRET_KEY=<secret>
STRIPE_WEBHOOK_SECRET=<secret>

# Local development
VITE_USE_EMULATOR=true
VITE_FUNCTIONS_BASE_URL=http://localhost:5001/...
```

## 📚 Documentation

- [Firestore Rules](./firestore.rules)
- [Analysis Prompts](./backend/functions/analysis/prompts/)

---

**Version:** 1.4.0 | **License:** Proprietary
<!-- Anti-gravity check: Verified -->
