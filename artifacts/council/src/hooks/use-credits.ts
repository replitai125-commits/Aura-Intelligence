import { createContext, useContext, useState, useCallback } from "react";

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
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const deductCredits = useCallback(async (
    _amount: number,
    _actionType = "query_full"
  ): Promise<boolean> => {
    return true;
  }, []);

  return {
    credits: null,
    creditsUsed: 0,
    plan: "free",
    loading: false,
    creditsUnavailable: true,
    deductCredits,
    refreshCredits: async () => {},
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
