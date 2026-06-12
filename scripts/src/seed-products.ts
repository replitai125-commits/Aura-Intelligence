import { getUncachableStripeClient } from "./stripeClient";

async function createProducts() {
  const stripe = await getUncachableStripeClient();
  console.log("Creating Council products in Stripe...");

  const existing = await stripe.products.search({ query: "name:'Council Pro' AND active:'true'" });
  if (existing.data.length > 0) {
    console.log("Council Pro already exists:", existing.data[0].id);
    const prices = await stripe.prices.list({ product: existing.data[0].id, active: true });
    for (const p of prices.data) {
      console.log(`  price ${p.id}: ${p.unit_amount}${p.currency} / ${(p.recurring as any)?.interval}`);
    }
    return;
  }

  const product = await stripe.products.create({
    name: "Council Pro",
    description: "100 councils/month · exports · decision memory · advanced templates",
    metadata: { plan: "pro" },
  });
  console.log("Created product:", product.id);

  const monthly = await stripe.prices.create({
    product: product.id,
    unit_amount: 1900,
    currency: "usd",
    recurring: { interval: "month" },
    metadata: { plan: "pro", interval: "month" },
  });
  console.log("Monthly price:", monthly.id, "($19/month)");

  const yearly = await stripe.prices.create({
    product: product.id,
    unit_amount: 15900,
    currency: "usd",
    recurring: { interval: "year" },
    metadata: { plan: "pro", interval: "year" },
  });
  console.log("Yearly price:", yearly.id, "($159/year)");

  console.log("\nDone! Add these price IDs to your app config.");
  console.log("Monthly:", monthly.id);
  console.log("Yearly:", yearly.id);
}

createProducts().catch((e) => {
  console.error(e);
  process.exit(1);
});
