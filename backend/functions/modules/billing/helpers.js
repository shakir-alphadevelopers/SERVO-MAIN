// backend/functions/modules/billing/helpers.js
// Billing helper functions and Stripe configuration

const { getDb, now } = require("../shared/firestore");

// Stripe pricing configuration
const PRICES = {
    pro: {
        tier: "PRO",
        priceId: "price_1Smx3q7f8OnGk5DIhleSOfHO",
        productId: "prod_TkRxCHlR0hlUPf",
    },
    advanced: {
        tier: "ADVANCED",
        priceId: "price_1Smx4e7f8OnGk5DI3bWUI4pQ",
        productId: "prod_TkRyfLnNWCdbJk",
    },
};

const PRICE_ID_TO_TIER = Object.values(PRICES).reduce((acc, p) => {
    acc[p.priceId] = p.tier;
    return acc;
}, {});

/**
 * Save Stripe customer ID mapping
 * @param {string} customerId - Stripe customer ID
 * @param {string} uid - User ID
 */
async function saveCustomerMapping(customerId, uid) {
    if (!customerId || !uid) return;
    const db = getDb(); // Get db instance
    await db.doc(`stripe_customers/${customerId}`).set({ uid, updatedAt: now() }, { merge: true });
}

/**
 * Get Stripe customer ID for user
 * @param {string} uid - User ID
 * @returns {Promise<string|null>} Stripe customer ID or null
 */
async function getStripeCustomerIdForUid(uid) {
    if (!uid) return null;

    const db = getDb(); // Get db instance
    const userSnap = await db.doc(`users/${uid}`).get();
    if (userSnap.exists) {
        const d = userSnap.data() || {};
        if (d.stripeCustomerId) return d.stripeCustomerId;
    }

    const extSnap = await db.doc(`customers/${uid}`).get();
    if (extSnap.exists) {
        const d = extSnap.data() || {};
        if (d.stripeId) return d.stripeId;
    }

    return null;
}

/**
 * Handle credit consumption errors
 * @param {Error} e - Error object
 * @param {Object} res - Express response object
 */
function handleConsumptionError(e, res) {
    if (e.code === "resource-exhausted" || e.statusCode === 429) {
        return res.status(429).json({
            error: "resource-exhausted",
            message: e.message || "Monthly credit limit reached",
        });
    }
    throw e;
}

module.exports = {
    PRICES,
    PRICE_ID_TO_TIER,
    saveCustomerMapping,
    getStripeCustomerIdForUid,
    handleConsumptionError
};
