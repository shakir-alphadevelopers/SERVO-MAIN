const admin = require('firebase-admin');

// Initialize Firebase Admin with default credentials
// This will use GOOGLE_APPLICATION_CREDENTIALS env var or default credentials
try {
    admin.initializeApp();
    console.log('✅ Firebase Admin initialized');
} catch (e) {
    console.log('⚠️  Firebase Admin already initialized');
}

const db = admin.firestore();

const TIER_SPEC = {
    FREE: { tier: 'FREE', creditsLimit: 10 },
    PRO: { tier: 'PRO', creditsLimit: 50 },
    ADVANCED: { tier: 'ADVANCED', creditsLimit: 500 },
};

async function migrateWorkspaces() {
    console.log('\n🔍 Fetching workspaces...');
    const workspacesSnapshot = await db.collection('workspaces').get();

    console.log(`📊 Found ${workspacesSnapshot.size} workspace(s)\n`);

    const batch = db.batch();
    let count = 0;

    workspacesSnapshot.forEach((doc) => {
        const data = doc.data();
        const updates = {};

        console.log(`📄 Workspace: ${doc.id}`);
        console.log(`   Current: tier="${data.tier || data.plan || 'N/A'}", creditsLimit=${data.creditsLimit || 'N/A'}`);

        // 1. Rename 'plan' to 'tier'
        if (data.plan && !data.tier) {
            updates.tier = String(data.plan).toUpperCase();
            console.log(`   ✏️  Adding tier="${updates.tier}" (from plan)`);
        }

        // 2. Fix creditsLimit based on tier
        const tier = updates.tier || data.tier || 'FREE';
        const tierUpper = String(tier).toUpperCase();
        const spec = TIER_SPEC[tierUpper] || TIER_SPEC.FREE;

        if (data.creditsLimit !== spec.creditsLimit) {
            updates.creditsLimit = spec.creditsLimit;
            console.log(`   💰 Updating creditsLimit: ${data.creditsLimit} -> ${spec.creditsLimit} (tier=${tierUpper})`);
        }

        // 3. Remove old 'plan' field
        if (data.plan) {
            updates.plan = admin.firestore.FieldValue.delete();
            console.log(`   🗑️  Removing 'plan' field`);
        }

        if (Object.keys(updates).length > 0) {
            updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
            batch.update(doc.ref, updates);
            count++;
            console.log(`   ✅ Queued for update\n`);
        } else {
            console.log(`   ⏭️  No changes needed\n`);
        }
    });

    if (count > 0) {
        console.log(`💾 Committing ${count} update(s) to Firestore...`);
        await batch.commit();
        console.log('✅ Migration complete!\n');
    } else {
        console.log('✅ No workspaces needed migration\n');
    }
}

// Run migration
console.log('🚀 Starting Firestore workspace migration...\n');
migrateWorkspaces()
    .then(() => {
        console.log('🎉 All done!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('\n❌ Migration failed:', error.message);
        console.error('\nFull error:', error);
        process.exit(1);
    });
