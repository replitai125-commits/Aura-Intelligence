import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/lib/supabase";

export interface StripePrice {
  id: string;
  unit_amount: number;
  currency: string;
  recurring: { interval: string; interval_count: number } | null;
  active: boolean;
  metadata: Record<string, string>;
}

export interface StripeProduct {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  metadata: Record<string, string>;
  prices: StripePrice[];
}

export interface StripeSubscription {
  id: string;
  status: string;
  currentPeriodEnd: number;
  cancelAtPeriodEnd: boolean;
  priceId: string | null;
}

async function authFetch(path: string, options: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
}

export function useStripeProducts() {
  const [products, setProducts] = useState<StripeProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/stripe/products")
      .then((r) => r.json())
      .then((d) => {
        setProducts(d.data ?? []);
        setError(null);
      })
      .catch(() => setError("Failed to load plans"))
      .finally(() => setLoading(false));
  }, []);

  return { products, loading, error };
}

export function useStripeSubscription() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<StripeSubscription | null>(null);
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/stripe/subscription");
      if (res.ok) {
        const data = await res.json();
        setSubscription(data.subscription);
        setPlan(data.plan === "pro" ? "pro" : "free");
      }
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { subscription, plan, loading, refresh };
}

export function useStripeCheckout() {
  const [loading, setLoading] = useState(false);

  const startCheckout = useCallback(async (priceId: string) => {
    setLoading(true);
    try {
      const res = await authFetch("/api/stripe/checkout", {
        method: "POST",
        body: JSON.stringify({ priceId }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error ?? "Failed to start checkout");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  return { startCheckout, loading };
}

export function useStripePortal() {
  const [loading, setLoading] = useState(false);

  const openPortal = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch("/api/stripe/portal", { method: "POST" });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error ?? "Failed to open billing portal");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  return { openPortal, loading };
}
