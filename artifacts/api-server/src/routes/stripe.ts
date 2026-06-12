import { Router, type IRouter } from "express";
import { stripeStorage } from "../lib/stripeStorage";
import { getUncachableStripeClient } from "../lib/stripeClient";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function extractUserId(req: any): string | null {
  try {
    const auth = req.headers["authorization"] as string | undefined;
    if (!auth?.startsWith("Bearer ")) return null;
    const payload = JSON.parse(
      Buffer.from(auth.slice(7).split(".")[1], "base64url").toString("utf8"),
    );
    return payload.sub ?? null;
  } catch { return null; }
}

function extractUserEmail(req: any): string | null {
  try {
    const auth = req.headers["authorization"] as string | undefined;
    if (!auth?.startsWith("Bearer ")) return null;
    const payload = JSON.parse(
      Buffer.from(auth.slice(7).split(".")[1], "base64url").toString("utf8"),
    );
    return payload.email ?? null;
  } catch { return null; }
}

function baseUrl(): string {
  return process.env.REPLIT_DOMAINS
    ? `https://${process.env.REPLIT_DOMAINS.split(",")[0].trim()}`
    : "http://localhost:24178";
}

/** GET /api/stripe/products */
router.get("/stripe/products", async (req, res) => {
  try {
    const products = await stripeStorage.listProductsWithPrices();
    res.json({ data: products });
  } catch (err) {
    req.log.error({ err }, "Failed to list stripe products");
    res.status(500).json({ error: "Failed to load products" });
  }
});

/** GET /api/stripe/subscription */
router.get("/stripe/subscription", async (req, res) => {
  try {
    const email = extractUserEmail(req);
    if (!email) { res.status(401).json({ error: "Authentication required" }); return; }

    const customer = await stripeStorage.getCustomerByEmail(email);
    if (!customer) { res.json({ subscription: null, plan: "free" }); return; }

    const sub = await stripeStorage.getSubscriptionForCustomer(customer.id);
    if (!sub) { res.json({ subscription: null, plan: "free" }); return; }

    const plan = sub.status === "active" || sub.status === "trialing" ? "pro" : "free";
    res.json({
      subscription: {
        id: sub.id,
        status: sub.status,
        currentPeriodEnd: sub.current_period_end,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        priceId: (sub as any).items?.data?.[0]?.price?.id ?? null,
      },
      plan,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get subscription");
    res.status(500).json({ error: "Failed to load subscription" });
  }
});

/** POST /api/stripe/checkout */
router.post("/stripe/checkout", async (req, res) => {
  try {
    const email = extractUserEmail(req);
    const userId = extractUserId(req);
    if (!email || !userId) { res.status(401).json({ error: "Authentication required" }); return; }

    const { priceId } = req.body;
    if (!priceId || typeof priceId !== "string") {
      res.status(400).json({ error: "priceId is required" }); return;
    }

    const stripe = await getUncachableStripeClient();

    let customer = await stripeStorage.getCustomerByEmail(email);
    let customerId = customer?.id;
    if (!customerId) {
      const newCustomer = await stripe.customers.create({ email, metadata: { userId } });
      customerId = newCustomer.id;
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: "subscription",
      success_url: `${baseUrl()}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl()}/pricing`,
      metadata: { userId },
      subscription_data: { metadata: { userId } },
    });

    res.json({ url: session.url });
  } catch (err) {
    req.log.error({ err }, "Failed to create checkout session");
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

/** POST /api/stripe/portal */
router.post("/stripe/portal", async (req, res) => {
  try {
    const email = extractUserEmail(req);
    if (!email) { res.status(401).json({ error: "Authentication required" }); return; }

    const customer = await stripeStorage.getCustomerByEmail(email);
    if (!customer) { res.status(404).json({ error: "No billing account found" }); return; }

    const stripe = await getUncachableStripeClient();
    const portalSession = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: `${baseUrl()}/settings`,
    });

    res.json({ url: portalSession.url });
  } catch (err) {
    req.log.error({ err }, "Failed to create portal session");
    res.status(500).json({ error: "Failed to open billing portal" });
  }
});

/** POST /api/stripe/sync-credits */
router.post("/stripe/sync-credits", async (req, res) => {
  try {
    const email = extractUserEmail(req);
    const userId = extractUserId(req);
    if (!email || !userId) { res.status(401).json({ error: "Authentication required" }); return; }

    const customer = await stripeStorage.getCustomerByEmail(email);
    if (!customer) { res.json({ plan: "free", subscription: null }); return; }

    const sub = await stripeStorage.getSubscriptionForCustomer(customer.id);
    const isPro = sub && (sub.status === "active" || sub.status === "trialing");
    if (isPro) logger.info({ userId, subId: sub.id }, "User has active pro subscription");

    res.json({
      plan: isPro ? "pro" : "free",
      subscription: sub
        ? { id: sub.id, status: sub.status, currentPeriodEnd: sub.current_period_end, cancelAtPeriodEnd: sub.cancel_at_period_end }
        : null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to sync credits");
    res.status(500).json({ error: "Failed to sync credits" });
  }
});

export default router;
