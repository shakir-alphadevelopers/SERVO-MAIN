// Quick test to verify learning endpoints are properly configured
const admin = require('firebase-admin');

// Mock initializeApp to bypass "no app" error during simple require test
if (admin.apps.length === 0) {
    admin.initializeApp({
        projectId: 'demo-project'
    });
}

const { submitCorrection } = require('./modules/ai/learningEndpoints');

console.log('Testing Learning Endpoints Configuration...');
console.log('submitCorrection type:', typeof submitCorrection);
console.log('submitCorrection name:', submitCorrection?.name || 'unnamed');

if (typeof submitCorrection === 'function') {
    console.log('✅ submitCorrection is properly exported');
} else {
    console.log('❌ submitCorrection export failed');
}
