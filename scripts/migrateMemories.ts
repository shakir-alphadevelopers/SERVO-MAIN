
const admin = require('firebase-admin');
// serviceAccount key file can be passed via GOOGLE_APPLICATION_CREDENTIALS env var
// or assumes default creds

// Check if app already initialized
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();
const COLLECTION = 'ai_memories_user';

async function migrate() {
    console.log(`Starting migration for ${COLLECTION}...`);

    try {
        const snapshot = await db.collection(COLLECTION).get();
        console.log(`Found ${snapshot.size} documents.`);

        let updatedCount = 0;
        let batch = db.batch();
        let batchCount = 0;

        for (const doc of snapshot.docs) {
            const data = doc.data();

            // If scope is missing, default to 'user'
            if (!data.scope) {
                // Log what we are updating
                // console.log(`Updating doc ${doc.id} with scope: 'user'`);

                batch.update(doc.ref, {
                    scope: 'user',
                    updatedAt: admin.firestore.FieldValue.serverTimestamp()
                });

                batchCount++;
                updatedCount++;

                // Batch limit is 500
                if (batchCount >= 400) {
                    await batch.commit();
                    console.log(`Committed batch of ${batchCount} updates.`);
                    batch = db.batch();
                    batchCount = 0;
                }
            }
        }

        if (batchCount > 0) {
            await batch.commit();
            console.log(`Committed final batch of ${batchCount} updates.`);
        }

        console.log(`Migration complete! Updated ${updatedCount} documents.`);
        process.exit(0);
    } catch (error) {
        console.error("Migration failed:", error);
        process.exit(1);
    }
}

migrate();
