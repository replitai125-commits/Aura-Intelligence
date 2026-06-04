import { createContext, useContext, useState, useCallback } from "react";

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
  loading: false,
  deductCredits: async () => false,
  showGateModal: () => {},
  hideGateModal: () => {},
  gateModalOpen: false,
});

export function useCredits() {
  return useContext(CreditsContext);
}

export function createCreditsState() {
  const [credits, setCredits] = useState<number | null>(null);
  const [gateModalOpen, setGateModalOpen] = useState(false);

  const deductCredits = useCallback(async (_amount: number): Promise<boolean> => {
    return true;
  }, []);

  return {
    credits,
    plan: "free",
    loading: false,
    deductCredits,
    showGateModal: () => setGateModalOpen(true),
    hideGateModal: () => setGateModalOpen(false),
    gateModalOpen,
  };
}
