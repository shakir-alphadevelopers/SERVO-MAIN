// backend/functions/modules/billing/checkout.js
// Stripe checkout session creation

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const Stripe = require("stripe");
const { setCors, readInput, cleanStr, toBool, FRONTEND_BASE_URL } = require("../shared/cors");
const { updateUser, updateWorkspace, getDb } = require("../shared/firestore");
const { verifyAuth, handleAuthError } = require("../shared/authMiddleware");
const { PRICES, saveCustomerMapping } = require("./helpers");
const { ensureWorkspaceForUser } = require("../workspaces/helpers");

const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");

/**
 * Create Stripe checkout session
 */
const createCheckoutSession = onRequest({ secrets: [stripeSecretKey] }, async (req, res) => {
    setCors(req, res);
    if (req.method === "OPTIONS") return res.status(204).send("");

    try {
        // ✅ SECURE: Verify token and extract UID from verified token
        const { uid, email: tokenEmail } = await verifyAuth(req);

        const input = readInput(req);
        const plan = cleanStr(input.plan);
        // ✅ Prefer email from token, allow override only if needed
        const email = tokenEmail || cleanStr(input.email);
        const fullName = cleanStr(input.fullName);
        const marketingConsent = toBool(input.marketingConsent ?? "false");

        if (!plan || !email || !fullName) {
            return res.status(400).send(
                "Missing required params. Example: ?plan=pro|advanced&fullName=Your%20Name (email from token)"
            );
        }

        if (!PRICES[plan]) return res.status(400).send("Invalid plan. Use pro or advanced.");

        const workspaceId = await ensureWorkspaceForUser(uid, fullName, email);
        const stripe = new Stripe(stripeSecretKey.value(), { apiVersion: "2024-06-20" });

        const db = getDb();
        const userRef = db.doc(`users/${uid}`);
        const userSnap = await userRef.get();
        const userData = userSnap.exists ? userSnap.data() : {};

        let customerId = userData?.stripeCustomerId || null;

        if (!customerId) {
            const customer = await stripe.customers.create({
                email,
                name: fullName,
                metadata: { firebaseUID: String(uid) },
            });

            customerId = customer.id;

            await updateUser(uid, {
                email,
                fullName,
                stripeCustomerId: customerId,
                marketingConsent,
            });

            await saveCustomerMapping(customerId, uid);
        } else {
            await updateUser(uid, { email, fullName, marketingConsent });
        }

        await updateWorkspace(workspaceId, { stripeCustomerId: customerId });

        let session;
        try {
            session = await stripe.checkout.sessions.create({
                mode: "subscription",
                customer: customerId,
                line_items: [{ price: PRICES[plan].priceId, quantity: 1 }],
                subscription_data: {
                    metadata: { workspaceId: String(workspaceId), firebaseUID: String(uid) },
                },
                success_url: `${FRONTEND_BASE_URL}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: `${FRONTEND_BASE_URL}/pricing?payment=cancel`,
                metadata: {
                    firebaseUID: String(uid),
                    workspaceId: String(workspaceId),
                    tier: PRICES[plan].tier,
                    priceId: PRICES[plan].priceId,
                    productId: PRICES[plan].productId,
                    email,
                    fullName,
                    marketingConsent: String(marketingConsent),
                },
            });
        } catch (stripeErr) {
            // Self-healing: If customer deleted/missing in Stripe, recreate and retry
            if (stripeErr.code === 'resource_missing') {
                logger.warn(`Stripe customer ${customerId} missing. Recreating...`);

                const newCustomer = await stripe.customers.create({
                    email,
                    name: fullName,
                    metadata: { firebaseUID: String(uid) },
                });
                customerId = newCustomer.id;

                // Update DB with new ID
                await updateUser(uid, { stripeCustomerId: customerId });
                await updateWorkspace(workspaceId, { stripeCustomerId: customerId });
                await saveCustomerMapping(customerId, uid);

                // Retry creation
                session = await stripe.checkout.sessions.create({
                    mode: "subscription",
                    customer: customerId,
                    line_items: [{ price: PRICES[plan].priceId, quantity: 1 }],
                    subscription_data: {
                        metadata: { workspaceId: String(workspaceId), firebaseUID: String(uid) },
                    },
                    success_url: `${FRONTEND_BASE_URL}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
                    cancel_url: `${FRONTEND_BASE_URL}/pricing?payment=cancel`,
                    metadata: {
                        firebaseUID: String(uid),
                        workspaceId: String(workspaceId),
                        tier: PRICES[plan].tier,
                        priceId: PRICES[plan].priceId,
                        productId: PRICES[plan].productId,
                        email,
                        fullName,
                        marketingConsent: String(marketingConsent),
                    },
                });
            } else {
                throw stripeErr;
            }
        }

        return res.status(200).json({
            checkoutUrl: session.url,
            sessionId: session.id,
            tier: PRICES[plan].tier,
            priceId: PRICES[plan].priceId,
            workspaceId,
        });
    } catch (err) {
        logger.error("createCheckoutSession error", err);
        return res.status(500).send("Failed to create checkout session");
    }
});

module.exports = {
    createCheckoutSession
};
