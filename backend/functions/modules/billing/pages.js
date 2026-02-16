// backend/functions/modules/billing/pages.js
// Payment success and pricing redirect pages

const { onRequest } = require("firebase-functions/v2/https");
const { FRONTEND_BASE_URL } = require("../shared/cors");

/**
 * Payment success redirect
 */
const paymentSuccess = onRequest((req, res) => {
    const sessionId = req.query.session_id ? String(req.query.session_id) : "";
    const url = sessionId
        ? `${FRONTEND_BASE_URL}/?payment=success&session_id=${encodeURIComponent(sessionId)}`
        : `${FRONTEND_BASE_URL}/?payment=success`;
    return res.redirect(url);
});

/**
 * Pricing page redirect
 */
const pricing = onRequest((req, res) => {
    return res.redirect(`${FRONTEND_BASE_URL}/pricing?payment=cancel`);
});

module.exports = {
    paymentSuccess,
    pricing
};
