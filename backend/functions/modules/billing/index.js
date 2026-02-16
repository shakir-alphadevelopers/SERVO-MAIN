// backend/functions/modules/billing/index.js
// Billing module - exports all billing functions

const checkout = require("./checkout");
const portal = require("./portal");
const backfill = require("./backfill");
const pages = require("./pages");
const webhook = require("./webhook");

module.exports = {
    // Checkout
    createCheckoutSession: checkout.createCheckoutSession,

    // Portal
    createBillingPortal: portal.createBillingPortal,

    // Webhook - COMPLETE IMPLEMENTATION
    stripeWebhook: webhook.stripeWebhook,

    // Backfill
    backfillSubscriptionLink: backfill.backfillSubscriptionLink,

    // Pages
    paymentSuccess: pages.paymentSuccess,
    pricing: pages.pricing
};
