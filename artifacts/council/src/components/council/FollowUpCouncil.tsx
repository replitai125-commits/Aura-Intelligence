import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Loader2, Brain, Cpu, CheckCircle2, AlertCircle, BookOpen,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { useCredits } from "@/hooks/use-credits";
import { ModelCard } from "./ModelCard";
import { SynthesisPanel } from "./SynthesisPanel";
import type { CouncilSynthesis, ModelResponse } from "@workspace/api-client-react";

const MAX_ROUNDS = 5;

// ── Types ─────────────────────────────────────────────────────────────────────

interface ModelState {
  label: string;
  content: string;
  assumptions: string[];
  confidence: number | null;
  status: "pending" | "streaming" | "complete";
}

interface FollowUpRound {
  id: string;
  question: string;
  models: { [index: number]: ModelState };
  synthesisText: string;
  synthesis: CouncilSynthesis | null;
  synthesisStatus: "pending" | "streaming" | "complete";
  status: "streaming" | "complete" | "error";
  error: string | null;
}

// ── Follow-up chip ────────────────────────────────────────────────────────────

type SourceTag = "CONFLICT" | "ASSUMPTION" | "EVIDENCE" | "SCENARIO" | "";

function parseFollowUpQuestion(q: string): { source: SourceTag; text: string } {
  const m = q.match(/^(CONFLICT|ASSUMPTION|EVIDENCE|SCENARIO):\s*([\s\S]*)/);
  if (m) return { source: m[1] as SourceTag, text: m[2].trim() };
  return { source: "", text: q };
}

const SOURCE_STYLE: Record<SourceTag, { label: string; cls: string }> = {
  CONFLICT:   { label: "Conflict",      cls: "text-red-500 bg-red-500/10 border-red-500/20" },
  ASSUMPTION: { label: "Assumption",    cls: "text-amber-500 bg-amber-500/10 border-amber-500/20" },
  EVIDENCE:   { label: "Evidence gap",  cls: "text-blue-500 bg-blue-500/10 border-blue-500/20" },
  SCENARIO:   { label: "Scenario",      cls: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20" },
  "":         { label: "",              cls: "text-muted-foreground" },
};

function FollowUpChip({
  question, onClick, disabled,
}: { question: string; onClick: () => void; disabled?: boolean }) {
  const { source, text } = parseFollowUpQuestion(question);
  const cfg = SOURCE_STYLE[source];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-start gap-2 w-full text-left px-3 py-2.5 rounded-lg",
        "border border-border/60 bg-card text-sm transition-all",
        "hover:border-primary/30 hover:bg-primary/5",
        "disabled:opacity-40 disabled:cursor-not-allowed"
      )}
    >
      {source && (
        <span className={cn(
          "shrink-0 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md border mt-0.5",
          cfg.cls
        )}>
          {cfg.label}
        </span>
      )}
      <span className="text-foreground/80 leading-snug">{text}</span>
    </button>
  );
}

// ── Single round display ──────────────────────────────────────────────────────

function RoundView({
  round, roundNumber, isLast, canFollowUp, sessionId, onFollowUpClick,
}: {
  round: FollowUpRound;
  roundNumber: number;
  isLast: boolean;
  canFollowUp: boolean;
  sessionId: number;
  onFollowUpClick: (q: string) => void;
}) {
  const isSynthesizing = round.synthesisStatus === "streaming";

  return (
    <div className="space-y-5">
      {/* Round header + question */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
            <span className="text-[10px] font-bold text-primary">{roundNumber}</span>
          </div>
          <span className="text-xs font-mono uppercase tracking-wider text-primary/70">
            Follow-up Council · Round {roundNumber}
          </span>
          <div className="ml-auto">
            {round.status === "complete" && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
            {round.status === "streaming" && <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />}
          </div>
        </div>
        <div className="ml-8 px-4 py-3 rounded-lg bg-primary/5 border border-primary/15">
          <p className="text-sm text-foreground leading-relaxed">{round.question}</p>
        </div>
      </div>

      {/* 3 model cards */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Model responses to follow-up
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => {
            const m = round.models[i];
            return (
              <ModelCard
                key={i}
                index={i}
                label={m.label}
                content={m.content}
                assumptions={m.assumptions}
                confidence={m.confidence}
                status={m.status}
              />
            );
          })}
        </div>
      </div>

      {/* Streaming synthesis placeholder */}
      {isSynthesizing && !round.synthesis && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="h-4 w-4 text-primary animate-pulse" />
            <span className="text-sm font-medium text-primary">Synthesizing follow-up…</span>
          </div>
          {round.synthesisText && (
            <div className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
              {round.synthesisText}
              <motion.span
                animate={{ opacity: [0, 1, 0] }}
                transition={{ repeat: Infinity, duration: 0.7 }}
                className="inline-block ml-1 w-0.5 h-4 bg-primary align-middle rounded-full"
              />
            </div>
          )}
        </div>
      )}

      {/* Synthesis result — chips only on last round when more rounds are possible */}
      {round.synthesis && (
        <SynthesisPanel
          synthesis={round.synthesis}
          onFollowUpClick={isLast && canFollowUp ? onFollowUpClick : undefined}
        />
      )}

      {/* Error */}
      {round.error && (
        <div className="flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {round.error}
        </div>
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

interface FollowUpCouncilProps {
  sessionId: number;
  originalQuery: string;
  originalSynthesis: CouncilSynthesis;
  originalModelResponses: ModelResponse[];
  prefillQuestion: string;
  onPrefillConsumed: () => void;
}

export function FollowUpCouncil({
  sessionId,
  originalSynthesis,
  prefillQuestion,
  onPrefillConsumed,
}: FollowUpCouncilProps) {
  const [rounds, setRounds] = useState<FollowUpRound[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const { deductCredits, showGateModal } = useCredits();

  useEffect(() => {
    if (prefillQuestion) {
      setPendingQuestion(prefillQuestion);
      onPrefillConsumed();
      textareaRef.current?.focus();
    }
  }, [prefillQuestion, onPrefillConsumed]);

  const isStreaming = rounds.some((r) => r.status === "streaming");
  const isComplete = rounds.length >= MAX_ROUNDS && !isStreaming;
  const canFollowUp = !isStreaming && rounds.length < MAX_ROUNDS;
  const nextRound = rounds.length + 1;
  const initialChips = originalSynthesis.followUpQuestions ?? [];

  const handleFollowUpChipClick = (q: string) => {
    const { text } = parseFollowUpQuestion(q);
    setPendingQuestion(text);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const handleSubmit = async () => {
    const question = pendingQuestion.trim();
    if (!question || isStreaming || rounds.length >= MAX_ROUNDS) return;

    const ok = await deductCredits(1, "query_followup");
    if (!ok) { showGateModal(); return; }

    const roundIndex = rounds.length;

    const newRound: FollowUpRound = {
      id: `${Date.now()}`,
      question,
      models: {
        0: { label: "Analyst",     content: "", assumptions: [], confidence: null, status: "pending" },
        1: { label: "Strategist",  content: "", assumptions: [], confidence: null, status: "pending" },
        2: { label: "Synthesizer", content: "", assumptions: [], confidence: null, status: "pending" },
      },
      synthesisText: "",
      synthesis: null,
      synthesisStatus: "pending",
      status: "streaming",
      error: null,
    };

    setRounds((prev) => [...prev, newRound]);
    setPendingQuestion("");

    const previousRoundsContext = rounds
      .filter((r) => r.status === "complete" && r.synthesis)
      .map((r) => ({
        question: r.question,
        synthesisSummary: r.synthesis?.summary ?? "",
      }));

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      const token = authSession?.access_token;

      const response = await fetch(`/api/council/sessions/${sessionId}/followup-council`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          question,
          round: roundIndex + 1,
          previousRounds: previousRoundsContext,
        }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) throw new Error("Request failed");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(part.slice(6));

            setRounds((prev) => {
              const next = [...prev];
              const round = { ...next[roundIndex] };
              const models = { ...round.models };

              if (data.type === "model_start") {
                models[data.modelIndex] = { ...models[data.modelIndex], label: data.modelLabel, status: "streaming" };
              } else if (data.type === "model_chunk") {
                models[data.modelIndex] = {
                  ...models[data.modelIndex],
                  content: (models[data.modelIndex].content ?? "") + (data.content ?? ""),
                };
              } else if (data.type === "model_done") {
                models[data.modelIndex] = {
                  ...models[data.modelIndex],
                  assumptions: data.assumptions ?? [],
                  confidence: data.confidence ?? null,
                  status: "complete",
                };
              } else if (data.type === "synthesis_start") {
                round.synthesisStatus = "streaming";
              } else if (data.type === "synthesis_chunk") {
                round.synthesisText = (round.synthesisText ?? "") + (data.content ?? "");
              } else if (data.type === "synthesis_done") {
                round.synthesis = {
                  summary: "",
                  agreements: [],
                  disagreements: [],
                  disagreementPoints: [],
                  uniqueInsights: [],
                  conflictAnalysis: "",
                  decisionMatrix: [],
                  evidenceGaps: [],
                  whatWouldChangeAnswer: [],
                  followUpQuestions: [],
                  actionPlan: [],
                  ...(data.synthesis as Partial<CouncilSynthesis>),
                  id: 0,
                  sessionId,
                  createdAt: new Date().toISOString(),
                } as CouncilSynthesis;
                round.synthesisStatus = "complete";
              } else if (data.type === "done") {
                round.status = "complete";
              } else if (data.type === "error") {
                round.error = (data.message as string) ?? "Something went wrong.";
                round.status = "error";
              }

              round.models = models;
              next[roundIndex] = round;
              return next;
            });
          } catch {
            // ignore incomplete chunks
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setRounds((prev) => {
        const next = [...prev];
        next[roundIndex] = {
          ...next[roundIndex],
          error: "Something went wrong. Please try again.",
          status: "error",
        };
        return next;
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="space-y-6">

      {/* Round cards — grow downward */}
      <AnimatePresence initial={false}>
        {rounds.map((round, i) => (
          <motion.div
            key={round.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className={cn(
              "rounded-xl border border-border/60 bg-card p-5",
              round.status === "streaming" && "border-primary/20"
            )}
          >
            <RoundView
              round={round}
              roundNumber={i + 1}
              isLast={i === rounds.length - 1}
              canFollowUp={canFollowUp}
              sessionId={sessionId}
              onFollowUpClick={handleFollowUpChipClick}
            />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Deep session complete */}
      {isComplete ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border bg-card p-8 text-center space-y-3"
        >
          <BookOpen className="h-7 w-7 text-muted-foreground mx-auto" />
          <div>
            <p className="text-sm font-semibold text-foreground mb-1">Deep session complete</p>
            <p className="text-sm text-muted-foreground">
              This has been saved to your Decision Journal — {MAX_ROUNDS} rounds of council analysis completed.
            </p>
          </div>
        </motion.div>
      ) : (
        /* Input area */
        <div className="space-y-4">

          {/* Initial chips — only shown before any rounds */}
          {rounds.length === 0 && initialChips.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                Suggested follow-ups
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {initialChips.slice(0, 4).map((q, i) => (
                  <FollowUpChip
                    key={i}
                    question={q}
                    onClick={() => handleFollowUpChipClick(q)}
                    disabled={isStreaming}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Text input + submit */}
          <div className="space-y-2">
            <div className="flex gap-2 items-end">
              <textarea
                ref={textareaRef}
                value={pendingQuestion}
                onChange={(e) => setPendingQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isStreaming
                    ? "Council is analyzing…"
                    : rounds.length === 0
                      ? "Ask a follow-up — all 3 models will re-analyze in parallel"
                      : `Round ${nextRound} — ask anything or click a suggestion above`
                }
                disabled={isStreaming}
                rows={2}
                className="flex-1 bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none resize-none focus:border-primary/50 transition-colors disabled:opacity-50"
              />
              <button
                onClick={handleSubmit}
                disabled={!pendingQuestion.trim() || isStreaming || rounds.length >= MAX_ROUNDS}
                className={cn(
                  "flex items-center justify-center w-10 h-10 rounded-xl transition-all shrink-0",
                  pendingQuestion.trim() && !isStreaming && rounds.length < MAX_ROUNDS
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                )}
              >
                {isStreaming
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />
                }
              </button>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground/60">
                ⏎ Send · Shift+⏎ New line · Runs all 3 models in parallel
              </p>
              <p className="text-xs text-muted-foreground/50">{rounds.length}/{MAX_ROUNDS} rounds</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
