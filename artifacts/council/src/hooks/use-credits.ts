import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";

interface CreditsContextValue {
  credits: number | null;
  creditsUsed: number;
  plan: string;
  loading: boolean;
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
  deductCredits: async () => false,
  refreshCredits: async () => {},
  showGateModal: () => {},
  hideGateModal: () => {},
  gateModalOpen: false,
});

export function useCredits() {
  return useContext(CreditsContext);
}

export function createCreditsState() {
  const { user } = useAuth();
  const [credits, setCredits] = useState<number | null>(null);
  const [creditsUsed, setCreditsUsed] = useState(0);
  const [plan, setPlan] = useState("free");
  const [loading, setLoading] = useState(false);
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const fetchCredits = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used, plan_type")
      .eq("user_id", user.id)
      .single();
    if (data) {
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
    }
  }, [user?.id, fetchCredits]);

  const deductCredits = useCallback(async (
    amount: number,
    actionType = "query_full"
  ): Promise<boolean> => {
    if (!user?.id) return false;

    // Always fetch fresh from Supabase — never use cached value
    const { data: fresh } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used")
      .eq("user_id", user.id)
      .single();

    if (!fresh || fresh.credits_remaining < amount) return false;

    const newRemaining = fresh.credits_remaining - amount;
    const newUsed = fresh.credits_used + amount;

    const { error } = await supabase
      .from("user_credits")
      .update({
        credits_remaining: newRemaining,
        credits_used: newUsed,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (error) return false;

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
  }, [user?.id]);

  return {
    credits,
    creditsUsed,
    plan,
    loading,
    deductCredits,
    refreshCredits: fetchCredits,
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
