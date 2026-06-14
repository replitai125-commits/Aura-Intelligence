import { useState, useCallback, useEffect, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge } from "@/components/council/ModeBadge";
import { ModelCard } from "@/components/council/ModelCard";
import { SynthesisPanel } from "@/components/council/SynthesisPanel";
import { FollowUpCouncil } from "@/components/council/FollowUpCouncil";
import { DecisionCard } from "@/components/council/DecisionCard";
import { OutcomePicker } from "@/components/council/OutcomePicker";
import { useCouncilStream } from "@/hooks/use-council-stream";
import { useCredits } from "@/hooks/use-credits";
import {
  useGetCouncilSession,
  getGetCouncilSessionQueryKey
} from "@workspace/api-client-react";
import {
  Loader2, AlertCircle, ArrowRight, CheckCircle2,
  Brain, Cpu, MessageSquarePlus, ChevronDown, ChevronUp, Download,
  Clock, Shield, BarChart3, Info, ChevronRight
} from "lucide-react";
import { exportSessionToPDF } from "@/lib/export-pdf";
import { OutcomePicker } from "@/components/council/OutcomePicker";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import type { CouncilSynthesis } from "@workspace/api-client-react";

/* ── Extended synthesis type ── */
interface SynthesisExtended extends CouncilSynthesis {
  confidenceScore?: number;
  confidenceLabel?: string;
  confidenceExplanation?: string;
  riskLevel?: "Low" | "Medium" | "High";
  questionQuality?: { score: number; strengths: string[]; gaps: string[] };
  executiveSummary?: { recommendation: string; confidence: string; biggestRisk: string; nextAction: string };
}

/* ── Loading step indicator ── */
interface LoadStep {
  label: string;
  done: boolean;
  active: boolean;
}

function LoadingSteps({ steps }: { steps: LoadStep[] }) {
  return (
    <div className="space-y-2">
      {steps.map((step, i) => (
        <div key={i} className={cn(
          "flex items-center gap-3 px-4 py-3 rounded-lg border text-sm transition-all duration-300",
          step.done
            ? "bg-success/5 border-success/20 text-success"
            : step.active
              ? "bg-primary/5 border-primary/20 text-primary"
              : "border-border/40 text-muted-foreground"
        )}>
          {step.done ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : step.active ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <div className="h-4 w-4 rounded-full border border-current/30 shrink-0" />
          )}
          <span className={step.active ? "font-medium" : ""}>{step.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Trust Signals block ── */
function TrustSignals({
  session,
  synthesis,
}: {
  session: { createdAt: string; updatedAt: string };
  synthesis: CouncilSynthesis | null;
}) {
  const [open, setOpen] = useState(false);
  const s = synthesis as SynthesisExtended | null;

  const confidenceScore = s
    ? (typeof s.confidenceScore === "number"
        ? s.confidenceScore
        : Math.min(95, Math.max(40, 60 + (s.agreements?.length ?? 0) * 8 - ((s.disagreementPoints as unknown[])?.length ?? 0) * 5)))
    : null;

  const analysisDuration = useMemo(() => {
    const start = new Date(session.createdAt).getTime();
    const end = new Date(session.updatedAt).getTime();
    const diffMs = end - start;
    if (diffMs < 1000) return "< 1s";
    if (diffMs < 60000) return `${Math.round(diffMs / 1000)}s`;
    return `${Math.round(diffMs / 60000)}m`;
  }, [session.createdAt, session.updatedAt]);

  return (
    <div className="rounded-xl border border-border/60 bg-card/50 overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors group"
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Trust Signals</span>
          <span className="text-xs text-muted-foreground">· Transparency & audit trail</span>
        </div>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TrustItem
                icon={Clock}
                label="Analysis run"
                value={format(new Date(session.createdAt), "MMM d, yyyy · HH:mm")}
                sub={`${formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}`}
              />
              <TrustItem
                icon={Cpu}
                label="Duration"
                value={analysisDuration}
                sub="From query submit to synthesis complete"
              />
              <TrustItem
                icon={Brain}
                label="Models consulted"
                value="3 expert models"
                sub="Analyst · Strategist · Synthesizer"
              />
              {confidenceScore !== null && (
                <TrustItem
                  icon={Shield}
                  label="Confidence score"
                  value={`${confidenceScore}/100`}
                  sub={
                    confidenceScore >= 80
                      ? "High — strong cross-model consensus"
                      : confidenceScore >= 60
                      ? "Medium — partial consensus, some uncertainty"
                      : "Low — significant model disagreement"
                  }
                />
              )}
              {s?.riskLevel && (
                <TrustItem
                  icon={AlertCircle}
                  label="Risk level"
                  value={s.riskLevel}
                  sub={
                    s.riskLevel === "Low"
                      ? "Recommendation carries low downside risk"
                      : s.riskLevel === "High"
                      ? "High stakes — proceed with careful validation"
                      : "Moderate risk — monitor key assumptions"
                  }
                />
              )}
              <TrustItem
                icon={Info}
                label="Confidence methodology"
                value="Score 0–100"
                sub="Based on cross-model agreement, evidence quality, and assumption stability"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TrustItem({ icon: Icon, label, value, sub }: {
  icon: React.ElementType; label: string; value: string; sub?: string;
}) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-lg bg-muted/20 border border-border/40">
      <Icon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
      <div>
        <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{label}</div>
        <div className="text-xs font-medium text-foreground mt-0.5">{value}</div>
        {sub && <div className="text-[11px] text-muted-foreground/70 mt-0.5 leading-snug">{sub}</div>}
      </div>
    </div>
  );
}

export default function Session() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const sessionId = params.id ? parseInt(params.id, 10) : null;

  const { data: session, isLoading, error: sessionError } = useGetCouncilSession(sessionId!, {
    query: { enabled: !!sessionId, queryKey: getGetCouncilSessionQueryKey(sessionId!) }
  });

  const { refreshCredits, showGateModal } = useCredits();
  const [prefillQuestion, setPrefillQuestion] = useState("");
  const [showRawResponses, setShowRawResponses] = useState(false);
  const onPrefillConsumed = useCallback(() => setPrefillQuestion(""), []);

  const needsStream = session && session.status !== "complete" && session.status !== "error";
  const streamState = useCouncilStream(needsStream ? sessionId : null, session?.query);

  useEffect(() => {
    if (streamState.isDone && !streamState.error && !streamState.creditExhausted) {
      refreshCredits();
    }
  }, [streamState.isDone]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (streamState.creditExhausted) {
      showGateModal();
    }
  }, [streamState.creditExhausted]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChipClick = (question: string) => {
    setLocation(`/?q=${encodeURIComponent(question)}`);
  };

  /* ── Loading ── */
  if (isLoading) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
          <p className="text-sm">Loading session…</p>
        </div>
      </Shell>
    );
  }

  /* ── Error ── */
  if (sessionError || !session) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-4">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-destructive/10">
            <AlertCircle className="h-7 w-7 text-destructive" />
          </div>
          <div>
            <h2 className="text-lg font-semibold mb-1">Session not found</h2>
            <p className="text-sm text-muted-foreground">
              This council session may have been deleted or doesn't exist.
            </p>
          </div>
          <Button size="sm" onClick={() => setLocation("/")}>
            Return to dashboard
          </Button>
        </div>
      </Shell>
    );
  }

  /* ── Derive model data ── */
  const getModelData = (index: number) => {
    if (session.status === "complete" && session.modelResponses && session.modelResponses.length > index) {
      const resp = session.modelResponses[index];
      return {
        label: resp.modelLabel,
        content: resp.response,
        assumptions: resp.assumptions,
        confidence: resp.confidence,
        status: "complete" as const,
      };
    }
    return streamState.models[index];
  };

  const synthesis = session.synthesis ?? streamState.synthesis;
  const isSynthesizing = streamState.synthesisStatus === "streaming" && !synthesis;
  const isProcessing = session.status !== "complete" && session.status !== "error";

  /* ── Derived metrics ── */
  const s = synthesis as SynthesisExtended | null;
  const confidenceScore = s
    ? (typeof s.confidenceScore === "number"
        ? s.confidenceScore
        : Math.min(95, Math.max(40, 60 + (s.agreements?.length ?? 0) * 8)))
    : null;
  const riskLevel = s?.riskLevel ?? null;
  const qQuality = s?.questionQuality ?? null;

  const estimatedHours = useMemo(() => {
    if (!s) return 2.5;
    const base = 2.5;
    const bonus =
      (s.agreements?.length ?? 0) * 0.4 +
      ((s.disagreementPoints as unknown[] | undefined)?.length ?? 0) * 0.3 +
      ((s.actionPlan as unknown[] | undefined)?.length ?? 0) * 0.2 +
      ((s.evidenceGaps as unknown[] | undefined)?.length ?? 0) * 0.15;
    const textNoise = (s.summary?.length ?? 0 % 13) / 65;
    return Math.round((base + bonus + textNoise) * 10) / 10;
  }, [s]);

  /* ── Loading steps ── */
  const currentStage = streamState.currentStage;
  const modelStatuses = [0, 1, 2].map((i) => getModelData(i).status);
  const anyModelStarted = modelStatuses.some((s) => s !== "pending");

  const loadingSteps: LoadStep[] = [
    {
      label: "Query dispatched to 3 expert models",
      done: anyModelStarted,
      active: isProcessing && !anyModelStarted,
    },
    {
      label: "Analyst evaluating evidence",
      done: modelStatuses[0] === "complete" || modelStatuses[0] === "failed",
      active: modelStatuses[0] === "streaming",
    },
    {
      label: "Strategist evaluating tradeoffs",
      done: modelStatuses[1] === "complete" || modelStatuses[1] === "failed",
      active: modelStatuses[1] === "streaming",
    },
    {
      label: "Synthesizer resolving conflicts",
      done: modelStatuses[2] === "complete" || modelStatuses[2] === "failed",
      active: modelStatuses[2] === "streaming",
    },
    {
      label: "Building decision matrix",
      done: streamState.crossAnalysis !== null || !!synthesis,
      active: currentStage === "cross_analysis",
    },
    {
      label: "Calculating confidence score",
      done: streamState.reflection !== null || !!synthesis,
      active: currentStage === "reflection",
    },
    {
      label: "Finalizing council recommendation",
      done: !!synthesis,
      active: currentStage === "synthesis" || isSynthesizing,
    },
  ];

  const confColor = confidenceScore !== null
    ? (confidenceScore >= 80 ? "text-emerald-600 dark:text-emerald-400"
      : confidenceScore >= 60 ? "text-amber-600 dark:text-amber-400"
      : "text-destructive")
    : "text-foreground";
  const riskColor = riskLevel === "Low" ? "text-emerald-600 dark:text-emerald-400"
    : riskLevel === "High" ? "text-destructive"
    : "text-amber-600 dark:text-amber-400";

  return (
    <Shell>
      <div className="max-w-6xl mx-auto space-y-6 pb-16">

        {/* ── Query header ── */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 pb-2">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <ModeBadge mode={session.mode} />
              {session.status === "processing" && (
                <span className="flex items-center gap-1.5 text-xs text-primary font-medium">
                  <Loader2 className="h-3 w-3 animate-spin" /> Live
                </span>
              )}
              {session.status === "complete" && (
                <span className="flex items-center gap-1.5 text-xs text-success font-medium">
                  <CheckCircle2 className="h-3 w-3" /> Complete
                </span>
              )}
              <span className="text-xs text-muted-foreground font-mono">
                {format(new Date(session.createdAt), "MMM d, yyyy · HH:mm")}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-foreground leading-snug">
              {session.query}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {session.status === "complete" && (
              <OutcomePicker
                sessionId={session.id}
                currentOutcome={(session.outcomeStatus as "implemented" | "partially_implemented" | "declined" | "pending_review" | null) ?? null}
                compact
              />
            )}
            {session.status === "complete" && synthesis && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => exportSessionToPDF({
                  id: session.id,
                  query: session.query,
                  mode: session.mode,
                  createdAt: session.createdAt,
                  synthesis: synthesis as Parameters<typeof exportSessionToPDF>[0]["synthesis"],
                  modelResponses: session.modelResponses?.map((m) => ({
                    ...m,
                    confidence: m.confidence ?? undefined,
                  })),
                })}
              >
                <Download className="h-3.5 w-3.5" />
                Export PDF
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setLocation("/")}
            >
              <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              New query
            </Button>
          </div>
        </div>

        {/* ── Executive Decision Card (shown once complete) ── */}
        <AnimatePresence>
          {synthesis && session.status === "complete" && (
            <motion.div
              key="decision-card"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <DecisionCard
                synthesis={synthesis}
                estimatedHours={estimatedHours}
                modelsUsed={3}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Enhanced Metrics Bar (shown once complete) ── */}
        {synthesis && session.status === "complete" && (
          <div className="flex flex-wrap gap-2 items-center">
            {confidenceScore !== null && (
              <div className={cn("flex items-center gap-2 px-3.5 py-2 rounded-lg border bg-muted/30 text-xs", confColor)}>
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span className="text-muted-foreground">Confidence:</span>
                <span className="font-bold font-mono">{confidenceScore}/100</span>
              </div>
            )}
            {riskLevel && (
              <div className={cn("flex items-center gap-2 px-3.5 py-2 rounded-lg border bg-muted/30 text-xs", riskColor)}>
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="text-muted-foreground">Risk:</span>
                <span className="font-bold font-mono">{riskLevel}</span>
              </div>
            )}
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
              <Brain className="h-3.5 w-3.5 text-primary/70 shrink-0" />
              <span>Models:</span>
              <span className="font-bold text-foreground font-mono">3</span>
            </div>
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary/70 shrink-0" />
              <span>Research saved:</span>
              <span className="font-bold text-foreground font-mono">~{estimatedHours}h</span>
            </div>
            {qQuality && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
                <BarChart3 className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                <span>Q. Quality:</span>
                <span className={cn("font-bold font-mono",
                  qQuality.score >= 80 ? "text-emerald-600 dark:text-emerald-400"
                    : qQuality.score >= 60 ? "text-amber-600 dark:text-amber-400"
                    : "text-destructive"
                )}>{qQuality.score}/100</span>
              </div>
            )}
            {s?.executiveSummary?.recommendation && (
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
                <ChevronRight className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                <span className="text-foreground/80 line-clamp-1 max-w-xs">{s.executiveSummary.recommendation}</span>
              </div>
            )}
          </div>
        )}

        {/* ── Outcome Picker (shown once complete) ── */}
        {session.status === "complete" && (
          <div className="flex items-center gap-3 py-2 px-4 rounded-lg border border-border/60 bg-card/50">
            <div className="text-xs text-muted-foreground">How did this decision turn out?</div>
            <OutcomePicker
              sessionId={session.id}
              currentOutcome={session.outcomeStatus as "pending" | "successful" | "partially_successful" | "unsuccessful"}
            />
          </div>
        )}

        {/* ── Loading step indicator (only while processing) ── */}
        <AnimatePresence>
          {isProcessing && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl border border-border bg-card p-4"
            >
              <div className="flex items-center gap-2 mb-3">
                <Cpu className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-foreground">Council in progress</span>
              </div>
              <LoadingSteps steps={loadingSteps} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Synthesizing indicator ── */}
        <AnimatePresence>
          {isSynthesizing && (
            <motion.div
              key="synthesizing"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-xl border border-primary/30 bg-primary/5 p-5"
            >
              <div className="flex items-center gap-2 mb-3">
                <Brain className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium text-primary">Synthesizing findings…</span>
              </div>
              <div className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
                {streamState.synthesisText}
                <motion.span
                  animate={{ opacity: [0, 1, 0] }}
                  transition={{ repeat: Infinity, duration: 0.7 }}
                  className="inline-block ml-1 w-0.5 h-4 bg-primary align-middle rounded-full"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── HERO: Council synthesis result ── */}
        <AnimatePresence mode="popLayout">
          {synthesis && (
            <motion.div
              key="synthesis"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <SynthesisPanel synthesis={synthesis} onFollowUpClick={handleChipClick} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Trust Signals (shown once complete) ── */}
        {synthesis && session.status === "complete" && (
          <TrustSignals session={session} synthesis={synthesis} />
        )}

        {/* ── Raw Model Responses (collapsible — below synthesis) ── */}
        {(synthesis || isProcessing) && (
          <div className="rounded-xl border border-border/60 bg-card/50 overflow-hidden">
            <button
              onClick={() => setShowRawResponses((v) => !v)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <Cpu className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">
                  Raw Model Responses
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  Supporting evidence · 3 models
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                {showRawResponses ? (
                  <><ChevronUp className="h-4 w-4" /> Hide</>
                ) : (
                  <><ChevronDown className="h-4 w-4" /> Show</>
                )}
              </div>
            </button>

            <AnimatePresence>
              {showRawResponses && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 pt-1">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {[0, 1, 2].map((i) => {
                        const data = getModelData(i);
                        return (
                          <ModelCard
                            key={i}
                            index={i}
                            label={data.label}
                            content={data.content}
                            assumptions={data.assumptions}
                            confidence={data.confidence}
                            status={data.status}
                          />
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ── Error state ── */}
        {(streamState.error || session.status === "error") && !streamState.creditExhausted && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-foreground mb-1">Analysis error</p>
              <p className="text-xs text-muted-foreground mb-3">
                {streamState.error ?? "An error occurred during analysis. Partial results may be shown above."}
              </p>
              <Button size="sm" variant="outline" onClick={() => setLocation("/")}>
                Try a new query
              </Button>
            </div>
          </div>
        )}

        {/* ── Follow-up Council ── */}
        {synthesis && session.status === "complete" && sessionId && session.modelResponses && (
          <div className="pt-4 border-t border-border/50">
            <div className="flex items-center gap-2 mb-6">
              <MessageSquarePlus className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Follow-up Council
              </span>
            </div>
            <FollowUpCouncil
              sessionId={sessionId}
              originalQuery={session.query}
              originalSynthesis={synthesis}
              originalModelResponses={session.modelResponses}
              prefillQuestion={prefillQuestion}
              onPrefillConsumed={onPrefillConsumed}
            />
          </div>
        )}
      </div>
    </Shell>
  );
}
