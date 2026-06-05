import { useState, useEffect, useRef } from "react";
import type { CouncilSynthesis } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";

export interface CrossAnalysis {
  keyAgreements: string[];
  keyConflicts: Array<{ point: string; positions: string[] }>;
  dominantConclusion: string;
  weakestAssumption: string;
}

export interface StreamState {
  models: {
    [key: number]: {
      label: string;
      content: string;
      assumptions: string[];
      confidence: number | null;
      status: "pending" | "streaming" | "complete" | "failed";
    };
  };
  synthesis: CouncilSynthesis | null;
  synthesisText: string;
  synthesisStatus: "pending" | "streaming" | "complete";
  currentStage: "models" | "cross_analysis" | "reflection" | "synthesis" | "done";
  crossAnalysis: CrossAnalysis | null;
  reflection: string | null;
  error: string | null;
  isDone: boolean;
  creditExhausted: boolean;
}

const DEFAULT_STATE: StreamState = {
  models: {
    0: { label: "Analyst", content: "", assumptions: [], confidence: null, status: "pending" },
    1: { label: "Strategist", content: "", assumptions: [], confidence: null, status: "pending" },
    2: { label: "Synthesizer", content: "", assumptions: [], confidence: null, status: "pending" },
  },
  synthesis: null,
  synthesisText: "",
  synthesisStatus: "pending",
  currentStage: "models",
  crossAnalysis: null,
  reflection: null,
  error: null,
  isDone: false,
  creditExhausted: false,
};

export function useCouncilStream(sessionId: number | null, query?: string) {
  const [state, setState] = useState<StreamState>(DEFAULT_STATE);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!sessionId || !query) return;

    setState(DEFAULT_STATE);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    const startStream = async () => {
      try {
        const { data: { session: authSession } } = await supabase.auth.getSession();
        const token = authSession?.access_token;

        const response = await fetch(`/api/council/sessions/${sessionId}/analyze`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ query }),
          signal: abortControllerRef.current?.signal,
        });

        if (!response.ok) {
          if (response.status === 402) {
            setState((prev) => ({ ...prev, creditExhausted: true, isDone: true }));
            return;
          }
          if (response.status === 403) {
            setState((prev) => ({ ...prev, error: "Authentication required to run analysis.", isDone: true }));
            return;
          }
          throw new Error(`Server error ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No reader available");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const part of parts) {
            if (!part.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(part.slice(6)) as Record<string, unknown>;

              setState((prev) => {
                const next = { ...prev };
                const models = { ...prev.models };

                if (data.type === "stage_start") {
                  next.currentStage = (data.stage as StreamState["currentStage"]) ?? prev.currentStage;
                } else if (data.type === "model_start") {
                  const idx = data.modelIndex as number;
                  models[idx] = {
                    ...models[idx],
                    label: (data.modelLabel as string) ?? models[idx].label,
                    status: "streaming",
                  };
                } else if (data.type === "model_chunk") {
                  const idx = data.modelIndex as number;
                  models[idx] = {
                    ...models[idx],
                    content: models[idx].content + ((data.content as string) ?? ""),
                  };
                } else if (data.type === "model_done") {
                  const idx = data.modelIndex as number;
                  if (data.failed) {
                    models[idx] = { ...models[idx], status: "failed" };
                  } else {
                    models[idx] = {
                      ...models[idx],
                      assumptions: (data.assumptions as string[]) ?? [],
                      confidence: data.confidence as number | null,
                      status: "complete",
                    };
                  }
                } else if (data.type === "cross_analysis_done") {
                  next.crossAnalysis = data.crossAnalysis as CrossAnalysis;
                } else if (data.type === "reflection_done") {
                  next.reflection = data.reflection as string;
                } else if (data.type === "synthesis_start") {
                  next.synthesisStatus = "streaming";
                  next.currentStage = "synthesis";
                } else if (data.type === "synthesis_chunk") {
                  next.synthesisText += (data.content as string) ?? "";
                } else if (data.type === "synthesis_done") {
                  next.synthesis = data.synthesis as CouncilSynthesis;
                  next.synthesisStatus = "complete";
                } else if (data.type === "done") {
                  next.isDone = true;
                  next.currentStage = "done";
                } else if (data.type === "error") {
                  next.error = (data.message as string) ?? "Analysis failed.";
                  next.isDone = true;
                }

                next.models = models;
                return next;
              });
            } catch {
              // Ignore parse errors for incomplete chunks
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        const message = err instanceof Error ? err.message : "Stream error";
        setState((prev) => ({ ...prev, error: message, isDone: true }));
      }
    };

    startStream();

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [sessionId, query]);

  return state;
}
