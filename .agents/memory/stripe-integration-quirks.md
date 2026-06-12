---
name: Stripe integration quirks
description: Critical non-obvious issues with stripe-replit-sync and Replit Stripe connector in this project
---

## Credential key name

The Replit Stripe connector's `settings` object uses `secret` (not `secret_key`) for the Stripe secret key. The publishable key is `publishable`. Always read `settings.secret ?? settings.secret_key` to be safe.

**Why:** The stripeClient.ts originally checked `settings.secret_key` which is `undefined`, causing silent auth failure even with a healthy connection.

**How to apply:** In any code that fetches Stripe credentials from `listConnections("stripe")` or the connectors API, use `settings.secret`.

---

## runMigrations esbuild bundle bug

`stripe-replit-sync`'s `runMigrations()` silently does nothing when called from inside an esbuild bundle. The function internally uses `__dirname` to locate its SQL migration files, which resolves incorrectly in bundled code.

**Why:** esbuild rewrites `__dirname` to the bundle output dir, not the installed package dir. `connectAndMigrate` checks `fs.existsSync(migrationsDirectory)` — if it returns false, it silently returns without migrating.

**How to apply:** Run `runMigrations` via a pre-start unbundled script (`migrate.mjs`) before launching the esbuild bundle. The dev script is `node migrate.mjs && node ./dist/index.mjs`.

The migration script lives at `artifacts/api-server/migrate.mjs` and is chained in the `dev` npm script.

---

## Stripe products were seeded twice

The seed endpoint (`POST /api/stripe/seed-products`) was called twice (creating two product runs). The endpoint now checks for existing products first and skips creation if they exist. The active "Council Pro" product used by the frontend is `prod_UgnTSnT0jfQfi4` with monthly price `price_1ThPsDEKGiiD44APlhPjIUJA` and yearly `price_1ThPsDEKGiiD44APSAWEtYvf`.

---

## Stripe webhook

The webhook handler must be registered **before** `express.json()` middleware in `app.ts` — Stripe requires the raw body buffer for signature verification. This is already correct in the current codebase.
