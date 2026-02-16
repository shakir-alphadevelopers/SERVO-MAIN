# Credit System Verification Guide

## Prerequisites
- Firebase emulators running OR production environment
- User with ADVANCED tier subscription
- Workspace document properly migrated (tier="ADVANCED", creditsLimit=500)

## Verification Steps

### Step 1: Verify Firestore Workspace Document
**Location**: Firestore Console → `workspaces/{workspaceId}`

**Expected fields**:
```json
{
  "tier": "ADVANCED",
  "creditsLimit": 500,
  "creditsUsed": 0,
  "billingCycleEnd": <Timestamp>,
  "status": "active",
  "ownerId": "<uid>",
  "updatedAt": <Timestamp>
}
```

**Check**:
- ✅ Field is `tier` (NOT `plan`)
- ✅ `creditsLimit` = 500 (for ADVANCED)
- ✅ `creditsUsed` starts at 0

---

### Step 2: Verify UI Shows Correct Limits
**Location**: Dashboard → Monthly Usage Widget

**Expected display**:
```
0 / 500 analyses used
500 remaining
Renews on [date]
```

**Check**:
- ✅ Shows 500 total (not 10 or 50)
- ✅ Shows 0 used initially
- ✅ Shows correct renewal date

---

### Step 3: Test Credit Consumption (curl)
**Run this command** (replace with your actual values):

```bash
curl -i -X POST "http://127.0.0.1:5001/gen-lang-client-0164773555/us-central1/geminiAnalyzeImage" \
  -H "Content-Type: application/json" \
  -d '{
    "uid": "YOUR_UID",
    "workspaceId": "YOUR_WORKSPACE_ID",
    "imageBase64": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "mimeType": "image/png",
    "context": {"product": "Test", "audience": "Test", "offer": "Test"},
    "language": "EN"
  }'
```

**Expected response**:
- HTTP 200 (or 500 if workspace not found - that's OK for this test)
- Check emulator logs for: `♻️ Cycle ended` or credit increment messages

---

### Step 4: Verify Firestore After Consumption
**Location**: Firestore Console → `workspaces/{workspaceId}`

**Expected**:
```json
{
  "creditsUsed": 1,
  "creditsLimit": 500,
  ...
}
```

**Check**:
- ✅ `creditsUsed` incremented from 0 to 1

---

### Step 5: Verify UI Updates in Real-Time
**Location**: Dashboard (keep open during test)

**Action**: Run curl command from Step 3

**Expected**:
- UI updates automatically (no refresh needed)
- Shows "1 / 500 analyses used"
- Shows "499 remaining"

**Check**:
- ✅ UI updates without page refresh
- ✅ Numbers match Firestore

---

### Step 6: Test Limit Enforcement
**Setup**: Manually set `creditsUsed: 500` in Firestore

**Action**: Run curl command again

**Expected response**:
```json
{
  "error": "resource-exhausted",
  "message": "Monthly credit limit reached"
}
```

**HTTP Status**: 429

**Check**:
- ✅ Request is rejected
- ✅ `creditsUsed` stays at 500 (doesn't increment)
- ✅ UI shows limit reached state

---

### Step 7: Test Lazy Reset
**Setup**: 
1. Set `creditsUsed: 3` in Firestore
2. Set `billingCycleEnd` to yesterday's date

**Action**: Run curl command

**Expected**:
- Request succeeds
- Firestore shows:
  - `creditsUsed: 1` (reset to 0, then incremented)
  - `billingCycleEnd: <new date 1 month ahead>`

**Check**:
- ✅ Credits reset automatically
- ✅ Billing cycle advanced by 1 month
- ✅ Only ONE credit consumed after reset

---

### Step 8: Verify Backend Logs
**Location**: Firebase Emulator logs OR Cloud Functions logs

**Look for**:
```
♻️ Cycle ended for ws=<workspaceId>. Resetting credits.
🚫 Limit reached for ws=<workspaceId> (500/500)
```

**Check**:
- ✅ Logs show workspace ID
- ✅ Logs show credits before/after
- ✅ No errors or crashes

---

## Common Issues & Fixes

### Issue: UI still shows 10 credits
**Cause**: Workspace document not migrated
**Fix**: Run migration script or manually update Firestore

### Issue: creditsUsed doesn't increment
**Cause**: Backend not calling consumeCredit
**Fix**: Verify all analysis endpoints call consumeCredit before AI call

### Issue: UI doesn't update in real-time
**Cause**: useUserProfile not listening to workspace
**Fix**: Check browser console for snapshot errors

### Issue: 429 error on first request
**Cause**: creditsLimit or creditsUsed corrupted
**Fix**: Reset workspace document fields manually

---

## Success Criteria

All of these must be true:
- ✅ Firestore workspace has `tier` (not `plan`)
- ✅ `creditsLimit` matches tier spec (10/50/500)
- ✅ UI shows correct limit from workspace
- ✅ Credits increment on each analysis
- ✅ UI updates in real-time
- ✅ Limit enforcement works (429 at limit)
- ✅ Lazy reset works (auto-reset after cycle)
- ✅ Backend logs show workspace operations
