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

export function createCreditsState(): CreditsContextValue {
  const { user } = useAuth();
  const [credits, setCredits] = useState<number | null>(null);
  const [creditsUsed, setCreditsUsed] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const fetchCredits = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from("user_credits")
      .select("credits_remaining, credits_used")
      .eq("user_id", user.id)
      .single();
    if (data) {
      setCredits(data.credits_remaining);
      setCreditsUsed(data.credits_used ?? 0);
    } else {
      setCredits(null);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      fetchCredits();
    } else {
      setCredits(null);
      setCreditsUsed(0);
    }
  }, [user?.id, fetchCredits]);

  // Credit deduction happens server-side on the analyze endpoint.
  // This always returns true — the server enforces actual limits.
  const deductCredits = useCallback(async (): Promise<boolean> => true, []);

  return {
    credits,
    creditsUsed,
    plan: "free",
    loading,
    creditsUnavailable: credits === null && !user?.id,
    deductCredits,
    refreshCredits: fetchCredits,
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
