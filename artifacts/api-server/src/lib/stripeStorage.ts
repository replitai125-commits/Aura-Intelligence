import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

export interface StripeProduct {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  metadata: Record<string, string>;
}

export interface StripePrice {
  id: string;
  product: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string; interval_count: number } | null;
  active: boolean;
  metadata: Record<string, string>;
}

export interface StripeSubscription {
  id: string;
  customer: string;
  status: string;
  current_period_end: number;
  cancel_at_period_end: boolean;
  items: { data: Array<{ price: { id: string; product: string } }> };
}

export const stripeStorage = {
  async listProductsWithPrices(): Promise<Array<StripeProduct & { prices: StripePrice[] }>> {
    const result = await db.execute(sql`
      SELECT
        p.id as product_id,
        p.name as product_name,
        p.description as product_description,
        p.active as product_active,
        p.metadata as product_metadata,
        pr.id as price_id,
        pr.unit_amount,
        pr.currency,
        pr.recurring,
        pr.active as price_active,
        pr.metadata as price_metadata
      FROM stripe.products p
      LEFT JOIN stripe.prices pr ON pr.product = p.id AND pr.active = true
      WHERE p.active = true
      ORDER BY p.name, pr.unit_amount
    `);

    const map = new Map<string, StripeProduct & { prices: StripePrice[] }>();
    for (const row of result.rows as any[]) {
      if (!map.has(row.product_id)) {
        map.set(row.product_id, {
          id: row.product_id,
          name: row.product_name,
          description: row.product_description,
          active: row.product_active,
          metadata: row.product_metadata ?? {},
          prices: [],
        });
      }
      if (row.price_id) {
        map.get(row.product_id)!.prices.push({
          id: row.price_id,
          product: row.product_id,
          unit_amount: row.unit_amount,
          currency: row.currency,
          recurring: row.recurring,
          active: row.price_active,
          metadata: row.price_metadata ?? {},
        });
      }
    }
    return Array.from(map.values());
  },

  async getCustomerByEmail(email: string): Promise<{ id: string } | null> {
    const result = await db.execute(
      sql`SELECT id FROM stripe.customers WHERE email = ${email} AND deleted = false LIMIT 1`,
    );
    return (result.rows[0] as any) ?? null;
  },

  async getSubscriptionForCustomer(customerId: string): Promise<StripeSubscription | null> {
    const result = await db.execute(sql`
      SELECT id, customer, status, current_period_end, cancel_at_period_end, items
      FROM stripe.subscriptions
      WHERE customer = ${customerId}
        AND status IN ('active', 'trialing', 'past_due')
      ORDER BY created DESC
      LIMIT 1
    `);
    return (result.rows[0] as any) ?? null;
  },

  async getSubscriptionById(subscriptionId: string): Promise<StripeSubscription | null> {
    const result = await db.execute(sql`
      SELECT id, customer, status, current_period_end, cancel_at_period_end, items
      FROM stripe.subscriptions
      WHERE id = ${subscriptionId}
      LIMIT 1
    `);
    return (result.rows[0] as any) ?? null;
  },
};
