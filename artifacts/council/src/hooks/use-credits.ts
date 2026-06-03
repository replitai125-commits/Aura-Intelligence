import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";

interface CreditsContextValue {
  credits: number | null;
  plan: string;
  loading: boolean;
  deductCredits: (amount: number) => Promise<boolean>;
  showGateModal: () => void;
  hideGateModal: () => void;
  gateModalOpen: boolean;
}

export const CreditsContext = createContext<CreditsContextValue>({
  credits: null,
  plan: "free",
  loading: true,
  deductCredits: async () => false,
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
  const [loading, setLoading] = useState(true);
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const fetchOrProvision = useCallback(async (userId: string) => {
    setLoading(true);
    const { data, error } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used, plan_type")
      .eq("user_id", userId)
      .single();

    if (error && error.code === "PGRST116") {
      // No row — first sign-in, provision 10 free credits
      const { data: inserted } = await supabase
        .from("user_credits")
        .insert({
          user_id: userId,
          credits_remaining: 10,
          credits_used: 0,
          plan_type: "free",
        })
        .select("credits_remaining, credits_used, plan_type")
        .single();
      setCredits(inserted?.credits_remaining ?? 10);
      setCreditsUsed(inserted?.credits_used ?? 0);
      setPlan(inserted?.plan_type ?? "free");
    } else if (data) {
      setCredits(data.credits_remaining);
      setCreditsUsed(data.credits_used);
      setPlan(data.plan_type);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.id) {
      fetchOrProvision(user.id);
    } else {
      setCredits(null);
      setLoading(false);
    }
  }, [user?.id, fetchOrProvision]);

  const deductCredits = useCallback(async (amount: number): Promise<boolean> => {
    if (!user?.id || credits === null) return false;
    if (credits < amount) return false;

    const newRemaining = credits - amount;
    const newUsed = creditsUsed + amount;

    // Optimistic update
    setCredits(newRemaining);
    setCreditsUsed(newUsed);

    const { error } = await supabase
      .from("user_credits")
      .update({
        credits_remaining: newRemaining,
        credits_used: newUsed,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (error) {
      // Revert on failure
      setCredits(credits);
      setCreditsUsed(creditsUsed);
      return false;
    }
    return true;
  }, [user?.id, credits, creditsUsed]);

  return {
    credits,
    plan,
    loading,
    deductCredits,
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
