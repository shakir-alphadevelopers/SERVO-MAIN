// backend/functions/modules/billing/portal.js
// Stripe billing portal

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const Stripe = require("stripe");
const { setCors, readInput, cleanStr, FRONTEND_BASE_URL } = require("../shared/cors");
const { getUidFromAuth } = require("../shared/auth");
const { getStripeCustomerIdForUid } = require("./helpers");

const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");

/**
 * Sanitize return URL to prevent open redirects
 */
function sanitizeReturnUrl(url) {
    try {
        if (!url) return null;
        const u = new URL(String(url));
        const allowed = new URL(FRONTEND_BASE_URL).origin;
        if (u.origin !== allowed) return null;
        return u.toString();
    } catch {
        return null;
    }
}

/**
 * Create billing portal session
 */
const createBillingPortal = onRequest({ secrets: [stripeSecretKey] }, async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    try {
        const stripe = new Stripe(stripeSecretKey.value(), { apiVersion: "2024-06-20" });

        let uid = await getUidFromAuth(req);
        if (!uid) uid = cleanStr(readInput(req).uid);

        if (!uid) {
            return res.status(401).json({
                error: "Unauthorized. Provide Authorization: Bearer <Firebase ID token> (preferred) or ?uid=...",
            });
        }

        const customerId = await getStripeCustomerIdForUid(uid);
        if (!customerId) {
            return res.status(400).json({
                error:
                    "Missing stripeCustomerId for this user. Ensure users/{uid}.stripeCustomerId (or customers/{uid}.stripeId) exists.",
            });
        }

        const rawReturnUrl = req.body && req.body.return_url ? String(req.body.return_url) : null;
        const returnUrl = sanitizeReturnUrl(rawReturnUrl) || `${FRONTEND_BASE_URL}/billing?portal=return`;

        const portalSession = await stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: returnUrl,
        });

        return res.status(200).json({ url: portalSession.url });
    } catch (err) {
        logger.error("createBillingPortal error", err);
        return res.status(500).json({ error: "Failed to create billing portal session" });
    }
});

module.exports = {
    createBillingPortal
};
