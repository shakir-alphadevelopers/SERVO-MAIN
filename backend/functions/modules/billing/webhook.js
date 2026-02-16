// backend/functions/modules/billing/webhook.js
// Stripe webhook handler - COMPLETE IMPLEMENTATION

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const Stripe = require("stripe");
const { getDb, now, updateUser, updateWorkspace } = require("../shared/firestore");
const { PRICE_ID_TO_TIER, saveCustomerMapping } = require("./helpers");
const { TIER_SPEC } = require("../workspaces/helpers");

const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");
const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");

/**
 * Resolve UID & Workspace from Stripe data (Multi-layer Fallback)
 */
async function resolveUidAndWorkspaceFromStripe(
    stripeCustomerId,
    stripeSubscriptionId,
    subMetadata,
    sessionMetadata
) {
    const db = getDb(); // Get db instance
    let workspaceId = subMetadata?.workspaceId || sessionMetadata?.workspaceId;
    let uid = subMetadata?.firebaseUID || sessionMetadata?.firebaseUID;

    if (workspaceId && uid) return { workspaceId, uid, method: "metadata" };

    if (stripeSubscriptionId && !workspaceId) {
        const wsQuery = await db
            .collection("workspaces")
            .where("stripeSubscriptionId", "==", stripeSubscriptionId)
            .limit(1)
            .get();
        if (!wsQuery.empty) {
            workspaceId = wsQuery.docs[0].id;
            if (!uid) uid = wsQuery.docs[0].data().ownerId;
            if (workspaceId) return { workspaceId, uid, method: "subscription_lookup" };
        }
    }

    if (stripeCustomerId && !workspaceId) {
        const wsQuery = await db
            .collection("workspaces")
            .where("stripeCustomerId", "==", stripeCustomerId)
            .limit(1)
            .get();
        if (!wsQuery.empty) {
            workspaceId = wsQuery.docs[0].id;
            if (!uid) uid = wsQuery.docs[0].data().ownerId;
            return { workspaceId, uid, method: "customer_lookup" };
        }
    }

    if (stripeCustomerId && (!uid || !workspaceId)) {
        const db = getDb(); // Get db instance
        const mapSnap = await db.doc(`stripe_customers/${stripeCustomerId}`).get();
        if (mapSnap.exists) uid = mapSnap.data().uid;
    }

    if (stripeCustomerId && !uid) {
        const extQuery = await db
            .collection("customers")
            .where("stripeId", "==", stripeCustomerId)
            .limit(1)
            .get();
        if (!extQuery.empty) uid = extQuery.docs[0].id;
    }

    if (uid && !workspaceId) {
        const userSnap = await db.doc(`users/${uid}`).get();
        if (userSnap.exists && userSnap.data().defaultWorkspaceId) {
            workspaceId = userSnap.data().defaultWorkspaceId;
        }
    }

    return { workspaceId, uid, method: "fallback_chain" };
}

/**
 * Check if status is a downgrade
 */
function isDowngradeStatus(newStatus, existingStatus) {
    const good = new Set(["active", "trialing"]);
    const bad = new Set(["incomplete", "incomplete_expired", "past_due", "unpaid"]);
    return good.has(existingStatus) && bad.has(newStatus);
}

/**
 * Determine if Stripe update should be applied (guard against old/bad events)
 */
async function shouldApplyStripeUpdate({ workspaceId, uid, eventCreatedSec, incomingStatus }) {
    if (workspaceId) {
        const db = getDb(); // Get db instance
        const wsRef = db.doc(`workspaces/${workspaceId}`);
        const wsSnap = await wsRef.get();
        if (wsSnap.exists) {
            const ws = wsSnap.data() || {};
            const last = ws.lastStripeEventCreatedAt?.seconds || ws.lastStripeEventCreatedAt?._seconds || null;

            if (last && eventCreatedSec && eventCreatedSec < last) {
                return { ok: false, reason: "older_event_than_workspace" };
            }

            if (ws.status && incomingStatus && isDowngradeStatus(incomingStatus, ws.status)) {
                return { ok: false, reason: "downgrade_guard_workspace" };
            }
        }
    }

    if (!workspaceId && uid) {
        const uRef = db.doc(`users/${uid}`);
        const uSnap = await uRef.get();
        if (uSnap.exists) {
            const u = uSnap.data() || {};
            const last = u.lastStripeEventCreatedAt?.seconds || u.lastStripeEventCreatedAt?._seconds || null;

            if (last && eventCreatedSec && eventCreatedSec < last) {
                return { ok: false, reason: "older_event_than_user" };
            }

            if (u.status && incomingStatus && isDowngradeStatus(incomingStatus, u.status)) {
                return { ok: false, reason: "downgrade_guard_user" };
            }
        }
    }

    return { ok: true, reason: "apply" };
}

/**
 * Sync subscription data to Firestore
 */
async function syncSubscriptionToFirestore({
    workspaceId,
    uid,
    tier,
    status,
    billingCycleEnd,
    cancelAtPeriodEnd,
    stripeCustomerId,
    stripeSubscriptionId,
    stripeEventId,
    stripeEventType,
    stripeEventCreatedAt,
    omitTier,
}) {
    const updates = {};

    if (workspaceId) {
        const wsData = {
            status,
            billingCycleEnd,
            cancelAtPeriodEnd,
            stripeCustomerId,
            stripeSubscriptionId,

            lastStripeEventAt: now(),
            lastStripeEventCreatedAt: stripeEventCreatedAt,
            lastStripeEventId: stripeEventId,
            lastStripeEventType: stripeEventType,
        };

        if (!omitTier && tier) {
            const tierName = String(tier).toUpperCase();
            const spec = TIER_SPEC[tierName] || TIER_SPEC.FREE;
            wsData.tier = spec.tier;
            wsData.creditsLimit = spec.creditsLimit;
        }
        await updateWorkspace(workspaceId, wsData);
        updates.workspaceId = workspaceId;
    }

    if (uid) {
        const userData = {
            status,
            billingCycleEnd,
            cancelAtPeriodEnd,
            stripeCustomerId,
            stripeSubscriptionId,

            lastStripeEventCreatedAt: stripeEventCreatedAt,
            lastStripeEventId: stripeEventId,
            lastStripeEventType: stripeEventType,
        };

        if (!omitTier && tier) {
            const tierName = String(tier).toUpperCase();
            const spec = TIER_SPEC[tierName] || TIER_SPEC.FREE;
            userData.tier = spec.tier;
            userData.creditsLimit = spec.creditsLimit;
        }
        await updateUser(uid, userData);
        updates.uid = uid;
    }

    return updates;
}

/**
 * Stripe webhook handler - processes subscription events
 */
const stripeWebhook = onRequest({ secrets: [stripeSecretKey, stripeWebhookSecret] }, async (req, res) => {
    const sig = req.headers["stripe-signature"];
    if (!sig) return res.status(400).send("Missing Stripe signature");

    const stripe = new Stripe(stripeSecretKey.value(), { apiVersion: "2024-06-20" });
    const db = getDb(); // Get db instance

    let event;
    try {
        event = stripe.webhooks.constructEvent(req.rawBody, sig, stripeWebhookSecret.value());
    } catch (err) {
        logger.error("Webhook signature failed", err);
        return res.status(400).send("Invalid signature");
    }

    const eventId = event.id;
    const eventType = event.type;
    const eventCreatedSec = Number(event.created || 0);

    const stripeEventCreatedAt = eventCreatedSec
        ? admin.firestore.Timestamp.fromMillis(eventCreatedSec * 1000)
        : null;

    // Idempotency check
    const eventRef = db.doc(`stripe_events/${eventId}`);
    const eventSnap = await eventRef.get();
    if (eventSnap.exists) {
        logger.info(`🔂 Event ${eventId} already processed.`);
        return res.status(200).send("idempotent");
    }

    logger.info(`🔔 Stripe Event received: ${eventType} [${eventId}]`);

    try {
        let stripeCustomerId, stripeSubscriptionId;
        let session, sub;
        let subMetadata = {},
            sessionMetadata = {};
        let status = null;
        let billingCycleEnd = null;
        let cancelAtPeriodEnd = false;
        let planUpper = null;
        let omitTier = false;

        if (eventType === "checkout.session.completed") {
            session = event.data.object;
            stripeCustomerId = session.customer || null;
            stripeSubscriptionId = session.subscription || null;
            sessionMetadata = session.metadata || {};
            status = null;
            planUpper = null;
            omitTier = true;
        } else if (eventType.startsWith("customer.subscription.")) {
            sub = event.data.object;

            stripeCustomerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
            stripeSubscriptionId = sub.id;
            status = sub.status || null;
            subMetadata = sub.metadata || {};

            if (sub.current_period_end) {
                billingCycleEnd = admin.firestore.Timestamp.fromMillis(sub.current_period_end * 1000);
            }
            cancelAtPeriodEnd = !!sub.cancel_at_period_end;

            const priceId = sub.items?.data?.[0]?.price?.id || sub.items?.data?.[0]?.plan?.id || null;
            if (priceId && PRICE_ID_TO_TIER[priceId]) {
                planUpper = String(PRICE_ID_TO_TIER[priceId]).toUpperCase();
                omitTier = false;
            } else {
                omitTier = true;
                logger.warn(
                    `⚠️ Unknown/missing priceId on ${eventType} sub=${stripeSubscriptionId}. priceId=${priceId}. Not overwriting tier.`
                );
            }
        } else {
            await eventRef.set({ processedAt: now(), eventType, note: "ignored" });
            return res.status(200).send("ignored");
        }

        const { workspaceId, uid, method } = await resolveUidAndWorkspaceFromStripe(
            stripeCustomerId,
            stripeSubscriptionId,
            subMetadata,
            sessionMetadata
        );

        if (!workspaceId && !uid) {
            logger.error(
                `🚨 FAILED to link event ${eventId}. type=${eventType} cust=${stripeCustomerId} sub=${stripeSubscriptionId}`
            );

            await eventRef.set({
                processedAt: now(),
                eventType,
                linked: false,
                method,
                stripeCustomerId,
                stripeSubscriptionId,
            });

            return res.status(200).send("unlinked");
        }

        if (stripeCustomerId && uid) await saveCustomerMapping(stripeCustomerId, uid);

        const guard = await shouldApplyStripeUpdate({
            workspaceId,
            uid,
            eventCreatedSec,
            incomingStatus: status || undefined,
        });

        if (!guard.ok) {
            logger.warn(
                `🛑 Skipping update due to guard: ${guard.reason}. event=${eventId} type=${eventType} ws=${workspaceId} uid=${uid} status=${status}`
            );

            await eventRef.set({
                processedAt: now(),
                eventType,
                workspaceId,
                uid,
                linked: true,
                method,
                skipped: true,
                skipReason: guard.reason,
                stripeCustomerId,
                stripeSubscriptionId,
                stripeEventCreatedSec: eventCreatedSec,
            });

            return res.status(200).send("skipped");
        }

        const syncPayload = {
            workspaceId,
            uid,
            stripeCustomerId,
            stripeSubscriptionId,
            status: status || undefined,
            billingCycleEnd: billingCycleEnd || undefined,
            cancelAtPeriodEnd: cancelAtPeriodEnd || false,
            stripeEventId: eventId,
            stripeEventType: eventType,
            stripeEventCreatedAt,
            omitTier,
        };

        if (!omitTier && planUpper) syncPayload.tier = planUpper;

        logger.info(`💾 Syncing to Firestore (method=${method})`, syncPayload);

        const result = await syncSubscriptionToFirestore(syncPayload);

        await eventRef.set({
            processedAt: now(),
            eventType,
            workspaceId,
            uid,
            linked: true,
            method,
            updates: result,
            stripeCustomerId,
            stripeSubscriptionId,
            stripeEventCreatedSec: eventCreatedSec,
        });

        return res.status(200).send("ok");
    } catch (err) {
        logger.error(`🔥 Webhook Error [${eventType}]`, err);
        return res.status(500).send("Webhook Error");
    }
});

module.exports = {
    stripeWebhook,
    stripeSecretKey,
    stripeWebhookSecret
};
