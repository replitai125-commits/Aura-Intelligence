import { useState, useEffect, useRef } from "react";
import type { CouncilSynthesis } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";

export interface StreamState {
  models: {
    [key: number]: {
      label: string;
      content: string;
      assumptions: string[];
      confidence: number | null;
      status: "pending" | "streaming" | "complete";
    };
  };
  synthesis: CouncilSynthesis | null;
  synthesisText: string;
  synthesisStatus: "pending" | "streaming" | "complete";
  error: string | null;
  isDone: boolean;
}

export function useCouncilStream(sessionId: number | null, query?: string) {
  const [state, setState] = useState<StreamState>({
    models: {
      0: { label: "Analyst", content: "", assumptions: [], confidence: null, status: "pending" },
      1: { label: "Strategist", content: "", assumptions: [], confidence: null, status: "pending" },
      2: { label: "Synthesizer", content: "", assumptions: [], confidence: null, status: "pending" },
    },
    synthesis: null,
    synthesisText: "",
    synthesisStatus: "pending",
    error: null,
    isDone: false,
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!sessionId || !query) return;

    // Reset state for new session
    setState({
      models: {
        0: { label: "Analyst", content: "", assumptions: [], confidence: null, status: "pending" },
        1: { label: "Strategist", content: "", assumptions: [], confidence: null, status: "pending" },
        2: { label: "Synthesizer", content: "", assumptions: [], confidence: null, status: "pending" },
      },
      synthesis: null,
      synthesisText: "",
      synthesisStatus: "pending",
      error: null,
      isDone: false,
    });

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
          throw new Error("Stream response not OK");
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
            if (part.startsWith("data: ")) {
              try {
                const data = JSON.parse(part.replace("data: ", ""));
                
                setState((prev) => {
                  const next = { ...prev };
                  const models = { ...prev.models };
                  
                  if (data.type === "model_start") {
                    models[data.modelIndex] = {
                      ...models[data.modelIndex],
                      label: data.modelLabel,
                      status: "streaming"
                    };
                  } else if (data.type === "model_chunk") {
                    models[data.modelIndex] = {
                      ...models[data.modelIndex],
                      content: models[data.modelIndex].content + data.content
                    };
                  } else if (data.type === "model_done") {
                    models[data.modelIndex] = {
                      ...models[data.modelIndex],
                      assumptions: data.assumptions || [],
                      confidence: data.confidence,
                      status: "complete"
                    };
                  } else if (data.type === "synthesis_start") {
                    next.synthesisStatus = "streaming";
                  } else if (data.type === "synthesis_chunk") {
                    next.synthesisText += data.content;
                  } else if (data.type === "synthesis_done") {
                    next.synthesis = data.synthesis;
                    next.synthesisStatus = "complete";
                  } else if (data.type === "done") {
                    next.isDone = true;
                  } else if (data.type === "error") {
                    next.error = data.message;
                    next.isDone = true;
                  }
                  
                  next.models = models;
                  return next;
                });
              } catch (e) {
                // Ignore parse errors for incomplete chunks
              }
            }
          }
        }
      } catch (err: any) {
        if (err.name === "AbortError") return;
        setState((prev) => ({ ...prev, error: err.message, isDone: true }));
      }
    };

    startStream();

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [sessionId, query]);

  return state;
}
