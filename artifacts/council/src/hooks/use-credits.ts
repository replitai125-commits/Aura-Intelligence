import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";

interface CreditsContextValue {
  credits: number | null;
  creditsUsed: number;
  plan: string;
  loading: boolean;
  creditsUnavailable: boolean;
  deductCredits: (amount: number, actionType?: string) => Promise<boolean>;
  refreshCredits: () => Promise<void>;
  showGateModal: () => void;
  hideGateModal: () => void;
  gateModalOpen: boolean;
}

export const CreditsContext = createContext<CreditsContextValue>({
  credits: null,
  creditsUsed: 0,
  plan: "free",
  loading: false,
  creditsUnavailable: false,
  deductCredits: async () => true,
  refreshCredits: async () => {},
  showGateModal: () => {},
  hideGateModal: () => {},
  gateModalOpen: false,
});

export function useCredits() {
  return useContext(CreditsContext);
}

/** How many free queries a user gets when the Supabase table can't be reached.
 *  Mirrors the signup bonus so the fallback matches the real limit. */
const FALLBACK_CREDITS = 5;

export function createCreditsState() {
  const { user } = useAuth();
  const [credits, setCredits] = useState<number | null>(null);
  const [creditsUsed, setCreditsUsed] = useState(0);
  const [plan, setPlan] = useState("free");
  const [loading, setLoading] = useState(false);
  const [gateModalOpen, setGateModalOpen] = useState(false);
  /** true when the Supabase table is missing or inaccessible */
  const [creditsUnavailable, setCreditsUnavailable] = useState(false);

  const fetchCredits = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used, plan_type")
      .eq("user_id", user.id)
      .single();

    if (error || !data) {
      // Table doesn't exist or user has no row yet — fail open with a large
      // default so core functionality isn't blocked by the credits system.
      setCreditsUnavailable(true);
      setCredits(FALLBACK_CREDITS);
      setCreditsUsed(0);
      setPlan("free");
    } else {
      setCreditsUnavailable(false);
      setCredits(data.credits_remaining);
      setCreditsUsed(data.credits_used);
      setPlan(data.plan_type);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      fetchCredits();
    } else {
      setCredits(null);
      setCreditsUsed(0);
      setPlan("free");
      setCreditsUnavailable(false);
    }
  }, [user?.id, fetchCredits]);

  const deductCredits = useCallback(async (
    amount: number,
    actionType = "query_full"
  ): Promise<boolean> => {
    if (!user?.id) return false;

    // If the credits table is unavailable, enforce limit using local React state
    // so users still respect the 5-query free tier even without Supabase.
    if (creditsUnavailable) {
      const current = credits ?? 0;
      if (current < amount) return false;
      setCredits(current - amount);
      setCreditsUsed((u) => u + amount);
      return true;
    }

    // Always fetch fresh from Supabase — never use cached value
    const { data: fresh, error } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used")
      .eq("user_id", user.id)
      .single();

    // If table is unreachable mid-session, fail open
    if (error || !fresh) return true;

    if (fresh.credits_remaining < amount) return false;

    const newRemaining = fresh.credits_remaining - amount;
    const newUsed = fresh.credits_used + amount;

    const { error: updateError } = await supabase
      .from("user_credits")
      .update({
        credits_remaining: newRemaining,
        credits_used: newUsed,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (updateError) return false;

    await supabase.from("credit_transactions").insert({
      user_id: user.id,
      action_type: actionType,
      credits_changed: -amount,
      description:
        actionType === "query_full"
          ? "Full Council analysis"
          : actionType === "query_followup"
          ? "Follow-up question"
          : `Used ${amount} credit${amount !== 1 ? "s" : ""}`,
      created_at: new Date().toISOString(),
    });

    setCredits(newRemaining);
    setCreditsUsed(newUsed);
    return true;
  }, [user?.id, creditsUnavailable]);

  return {
    credits,
    creditsUsed,
    plan,
    loading,
    creditsUnavailable,
    deductCredits,
    refreshCredits: fetchCredits,
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
