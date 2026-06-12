import { Router, type IRouter } from "express";
import { getUncachableStripeClient } from "../lib/stripeClient";
import { logger } from "../lib/logger";

const router: IRouter = Router();

/**
 * POST /api/stripe/seed-products
 * One-time admin endpoint to create Stripe products.
 * Protected by a secret header — only call from a trusted admin context.
 */
router.post("/stripe/seed-products", async (req, res) => {
  const secret = req.headers["x-seed-secret"];
  const expected = process.env.SEED_SECRET ?? "council-seed-2024";
  if (secret !== expected) { res.status(403).json({ error: "Forbidden" }); return; }

  try {
    const stripe = await getUncachableStripeClient();

    const existing = await stripe.products.search({
      query: "name:'Council Pro' AND active:'true'",
    });

    if (existing.data.length > 0) {
      const product = existing.data[0];
      const prices = await stripe.prices.list({ product: product.id, active: true });
      logger.info({ productId: product.id, priceCount: prices.data.length }, "Products already exist");
      res.json({
        message: "Products already exist",
        product: { id: product.id, name: product.name },
        prices: prices.data.map((p) => ({
          id: p.id,
          interval: (p.recurring as any)?.interval,
          amount: p.unit_amount,
        })),
      });
      return;
    }

    const product = await stripe.products.create({
      name: "Council Pro",
      description: "100 councils/month · PDF exports · decision memory · advanced templates",
      metadata: { plan: "pro" },
    });

    const monthly = await stripe.prices.create({
      product: product.id,
      unit_amount: 1900,
      currency: "usd",
      recurring: { interval: "month" },
      metadata: { plan: "pro", interval: "month" },
    });

    const yearly = await stripe.prices.create({
      product: product.id,
      unit_amount: 15900,
      currency: "usd",
      recurring: { interval: "year" },
      metadata: { plan: "pro", interval: "year" },
    });

    logger.info({ productId: product.id, monthlyId: monthly.id, yearlyId: yearly.id }, "Products seeded");
    res.json({
      message: "Products created successfully",
      product: { id: product.id, name: product.name },
      prices: [
        { id: monthly.id, interval: "month", amount: monthly.unit_amount },
        { id: yearly.id, interval: "year", amount: yearly.unit_amount },
      ],
    });
  } catch (err) {
    logger.error({ err }, "Failed to seed products");
    res.status(500).json({ error: "Failed to seed products" });
  }
});

export default router;
