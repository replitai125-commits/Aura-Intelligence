/**
 * Pre-start migration runner.
 * Runs stripe-replit-sync migrations BEFORE the esbuild bundle starts,
 * because esbuild breaks __dirname resolution inside stripe-replit-sync.
 */
import { runMigrations } from "stripe-replit-sync";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.log("[migrate] DATABASE_URL not set — skipping Stripe migrations");
  process.exit(0);
}

try {
  await runMigrations({ databaseUrl });
  console.log("[migrate] Stripe schema ready");
} catch (err) {
  console.error("[migrate] Stripe migration failed:", err.message);
  // Non-fatal — server can still start without Stripe billing
}
