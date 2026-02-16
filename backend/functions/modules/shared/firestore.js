// backend/functions/modules/shared/firestore.js
// Firestore utilities for Firebase Functions

const admin = require("firebase-admin");

// Lazy-load Firestore instance (initialized in main index.js)
// This prevents "no app" error when modules are loaded before initializeApp()
let _db = null;
const getDb = () => {
    if (!_db) {
        _db = admin.firestore();
    }
    return _db;
};

// Export as both getter property AND function for compatibility
Object.defineProperty(exports, 'db', {
    get: getDb
});

// Also export the function directly
exports.getDb = getDb;

// Use a getter for FieldValue to ensure it's accessed only after initialization
const getFieldValue = () => admin.firestore.FieldValue;

/**
 * Get current server timestamp
 * @returns {FieldValue} Server timestamp
 */
const now = () => getFieldValue().serverTimestamp();

/**
 * Update user document in Firestore
 * @param {string} uid - User ID
 * @param {Object} data - Data to update
 */
async function updateUser(uid, data) {
    if (!uid) return;
    const db = getDb(); // Get db instance
    const payload = { ...data, updatedAt: now() };
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
    await db.doc(`users/${uid}`).set(payload, { merge: true });
}

/**
 * Update workspace document in Firestore
 * @param {string} workspaceId - Workspace ID
 * @param {Object} data - Data to update
 */
async function updateWorkspace(workspaceId, data) {
    if (!workspaceId) return;
    const db = getDb(); // Get db instance
    const payload = { ...data, updatedAt: now() };
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);
    await db.doc(`workspaces/${workspaceId}`).set(payload, { merge: true });
}

/**
 * Check if user is a member of workspace
 * @param {string} workspaceId - Workspace ID
 * @param {string} uid - User ID
 * @returns {Promise<boolean>} True if user is member
 */
async function isMember(workspaceId, uid) {
    if (!workspaceId || !uid) return false;
    const db = getDb(); // Get db instance
    const ref = db.doc(`workspaces/${workspaceId}/members/${uid}`);
    const snap = await ref.get();
    return snap.exists;
}

// Export functions directly to satisfy exports object
// Export FieldValue as a property that calls the getter
Object.defineProperty(exports, 'FieldValue', {
    get: getFieldValue
});

exports.now = now;
exports.updateUser = updateUser;
exports.updateWorkspace = updateWorkspace;
exports.isMember = isMember;

// Note: db and getDb are already exported above
