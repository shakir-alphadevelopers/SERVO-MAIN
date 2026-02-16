import admin from 'firebase-admin';
import { readFileSync } from 'fs';

// Initialize Firebase Admin
const serviceAccount = JSON.parse(
    readFileSync('./backend/functions/serviceAccountKey.json', 'utf8')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

const TIER_SPEC = {
    FREE: { tier: 'FREE', creditsLimit: 10 },
    PRO: { tier: 'PRO', creditsLimit: 50 },
    ADVANCED: { tier: 'ADVANCED', creditsLimit: 500 },
};

async function migrateWorkspaces() {
    console.log('🔍 Fetching workspaces...');
    const workspacesSnapshot = await db.collection('workspaces').get();

    console.log(`📊 Found ${workspacesSnapshot.size} workspace(s)`);

    const batch = db.batch();
    let count = 0;

    workspacesSnapshot.forEach((doc) => {
        const data = doc.data();
        const updates = {};

        // 1. Rename 'plan' to 'tier'
        if (data.plan && !data.tier) {
            updates.tier = String(data.plan).toUpperCase();
            console.log(`✏️  Workspace ${doc.id}: plan="${data.plan}" -> tier="${updates.tier}"`);
        }

        // 2. Fix creditsLimit based on tier
        const tier = updates.tier || data.tier || 'FREE';
        const tierUpper = String(tier).toUpperCase();
        const spec = TIER_SPEC[tierUpper] || TIER_SPEC.FREE;

        if (data.creditsLimit !== spec.creditsLimit) {
            updates.creditsLimit = spec.creditsLimit;
            console.log(`💰 Workspace ${doc.id}: creditsLimit ${data.creditsLimit} -> ${spec.creditsLimit} (tier=${tierUpper})`);
        }

        // 3. Remove old 'plan' field
        if (data.plan) {
            updates.plan = admin.firestore.FieldValue.delete();
        }

        if (Object.keys(updates).length > 0) {
            updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
            batch.update(doc.ref, updates);
            count++;
        }
    });

    if (count > 0) {
        console.log(`\n💾 Committing ${count} update(s)...`);
        await batch.commit();
        console.log('✅ Migration complete!');
    } else {
        console.log('✅ No workspaces needed migration');
    }
}

// Run migration
migrateWorkspaces()
    .then(() => {
        console.log('\n🎉 All done!');
        process.exit(0);
    })
    .catch((error) => {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    });
