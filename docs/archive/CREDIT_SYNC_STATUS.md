# Credit Consumption & Frontend Sync - Status Report

## ✅ Credit Consumption (Backend)

### Current Implementation

**File**: `backend/functions/index.js` (lines 448-505)

**What happens**:
1. `consumeCredit(uid, workspaceId)` is called
2. **ONLY workspace is updated** (line 498-501):
   ```javascript
   tx.update(wsRef, {
     creditsUsed: admin.firestore.FieldValue.increment(1),
     updatedAt: FieldValue.serverTimestamp(),
   });
   ```
3. User document is **NOT updated** ✅ (correct - workspace is authority)

### Where Credits Are Consumed

All analysis endpoints call `consumeCredit`:
- ✅ `geminiAnalyzeImage` (line 1244)
- ✅ `geminiAnalyzeCsv` (line 1398)
- ✅ `geminiAnalyze` (line 1495)
- ✅ `generateUpgradedBanner` (line 1704)
- ✅ `analyzeCsv` (line 1776)

**Result**: Credits ARE being consumed from workspace ✅

---

## ✅ Frontend Sync

### Current Implementation

**File**: `hooks/useUserProfile.ts` (lines 126-160)

**What happens**:
1. User logs in
2. Hook reads `activeWorkspaceId` from user document
3. **Sets up real-time listener on workspace**:
   ```typescript
   const wsRef = doc(db, "workspaces", activeWorkspaceId);
   (window as any)._wsUnsubscribe = onSnapshot(wsRef, (wsSnap) => {
     // Updates profile with workspace data
     creditsUsed: Number(wsData.creditsUsed ?? userData.creditsUsed ?? 0),
     creditsLimit: Number(wsData.creditsLimit ?? userData.creditsLimit ?? 10),
   });
   ```

**Result**: Frontend DOES sync with workspace in real-time ✅

---

## ⚠️ Potential Issues

### Issue 1: User Document Still Has Credits Fields

**Problem**: User document has `creditsUsed` and `creditsLimit` fields that are NOT updated.

**Example** (from your screenshot):
```
users/Poz2W4CYm6MqpzlQbJ2QUKw39uH2:
  creditsLimit: 10
  creditsUsed: 0
  tier: "FREE"
```

**Impact**: 
- Confusing when looking at Firestore
- Fallback values if workspace not found (line 145-146)
- User doc is stale

**Solution Options**:
1. **Keep user fields as cache** (current) - workspace is authority, user is fallback
2. **Sync user fields** - update user doc when workspace changes (extra writes)
3. **Remove user fields** - only workspace has credits (cleaner, but breaks fallback)

**Recommendation**: Keep current approach (workspace authority, user fallback)

### Issue 2: UI Not Updating After Analysis

**Problem**: You said "workspace creditsUsed changes but UI doesn't update"

**Possible Causes**:
1. **Browser cache** - old React state
2. **Listener not attached** - workspace listener fails silently
3. **Console errors** - check browser console

**Debug Steps**:
1. Open browser console (F12)
2. Run analysis
3. Check for:
   - "✅ Workspace ensured: ..." message
   - Firestore snapshot updates
   - Any errors

---

## 🔧 Recommended Actions

### 1. Verify Workspace Listener is Active

Add debug logging to `useUserProfile.ts`:

```typescript
(window as any)._wsUnsubscribe = onSnapshot(wsRef, (wsSnap) => {
  console.log("📊 Workspace snapshot update:", wsSnap.data());
  // ... rest of code
});
```

### 2. Test Credit Consumption

**Steps**:
1. Check Firestore workspace: `creditsUsed: 0`
2. Run analysis
3. Check Firestore workspace: `creditsUsed: 1`
4. Check UI: Should show "1 / 10 used"

**If UI doesn't update**:
- Hard refresh (Cmd+Shift+R)
- Check console for errors
- Verify workspace listener is attached

### 3. Optional: Sync User Document

If you want user document to also update (for consistency):

**Add to `consumeCredit` function**:
```javascript
// After workspace update
tx.update(db.doc(`users/${uid}`), {
  creditsUsed: admin.firestore.FieldValue.increment(1),
  updatedAt: FieldValue.serverTimestamp(),
});
```

**Pros**: User doc stays in sync
**Cons**: Extra write operation (costs more)

---

## Summary

| Item | Status | Notes |
|------|--------|-------|
| Credits consumed from workspace | ✅ Working | Only workspace updated (correct) |
| Credits consumed from user | ❌ Not implemented | Optional - workspace is authority |
| Frontend listens to workspace | ✅ Working | Real-time onSnapshot |
| UI updates after consumption | ⚠️ Unknown | Need to test with console open |

**Next Steps**:
1. Test with browser console open
2. Verify workspace listener is active
3. Check if UI updates after analysis
4. If not, debug with console logs
