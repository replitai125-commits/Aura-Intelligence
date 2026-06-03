import { useState, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge } from "@/components/council/ModeBadge";
import { ModelCard } from "@/components/council/ModelCard";
import { SynthesisPanel } from "@/components/council/SynthesisPanel";
import { FollowUpThread } from "@/components/council/FollowUpThread";
import { useCouncilStream } from "@/hooks/use-council-stream";
import { useCredits } from "@/hooks/use-credits";
import {
  useGetCouncilSession,
  useCreateCouncilSession,
  getGetCouncilSessionQueryKey
} from "@workspace/api-client-react";
import {
  Loader2, AlertCircle, ArrowRight, CheckCircle2,
  Brain, Cpu, MessageSquarePlus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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

export default function Session() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const sessionId = params.id ? parseInt(params.id, 10) : null;

  const { data: session, isLoading, error: sessionError } = useGetCouncilSession(sessionId!, {
    query: { enabled: !!sessionId, queryKey: getGetCouncilSessionQueryKey(sessionId!) }
  });

  const createSession = useCreateCouncilSession();
  const [prefillQuestion, setPrefillQuestion] = useState("");
  const onPrefillConsumed = useCallback(() => setPrefillQuestion(""), []);
  const { deductCredits, showGateModal } = useCredits();

  const needsStream = session && session.status !== "complete" && session.status !== "error";
  const streamState = useCouncilStream(needsStream ? sessionId : null, session?.query);

  // Chip clicks fill the follow-up input (don't create a new session)
  const handleChipClick = (question: string) => setPrefillQuestion(question);

  // "Re-run full Council" — costs 3 credits
  const handleRerunCouncil = async (query: string) => {
    const ok = await deductCredits(3);
    if (!ok) { showGateModal(); return; }
    createSession.mutate(
      { data: { query } },
      { onSuccess: (s) => setLocation(`/session/${s.id}`) }
    );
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

  /* ── Compute loading steps ── */
  const modelStatuses = [0, 1, 2].map((i) => getModelData(i).status);
  const allModelsDone = modelStatuses.every((s) => s === "complete");
  const loadingSteps: LoadStep[] = [
    { label: "Dispatching query to 3 models", done: modelStatuses.some((s) => s !== "pending"), active: false },
    { label: "Analyst analyzing", done: modelStatuses[0] === "complete", active: modelStatuses[0] === "streaming" },
    { label: "Strategist analyzing", done: modelStatuses[1] === "complete", active: modelStatuses[1] === "streaming" },
    { label: "Synthesizer analyzing", done: modelStatuses[2] === "complete", active: modelStatuses[2] === "streaming" },
    { label: "Synthesizing findings and building decision matrix", done: !!synthesis, active: isSynthesizing || (allModelsDone && !synthesis) },
  ];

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

          {/* Quick actions */}
          <div className="flex items-center gap-2 shrink-0">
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

        {/* ── Synthesis panel (hero, above model cards) ── */}
        <AnimatePresence mode="popLayout">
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

        {/* ── Model cards ── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Cpu className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Individual model responses
            </span>
          </div>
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

        {/* ── Error state ── */}
        {(streamState.error || session.status === "error") && (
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

        {/* ── Follow-up conversation thread ── */}
        {synthesis && session.status === "complete" && sessionId && session.modelResponses && (
          <div className="pt-4 border-t border-border/50">
            <div className="flex items-center gap-2 mb-4">
              <MessageSquarePlus className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Follow-up conversation
              </span>
            </div>
            <FollowUpThread
              sessionId={sessionId}
              originalQuery={session.query}
              synthesis={synthesis}
              modelResponses={session.modelResponses}
              prefillQuestion={prefillQuestion}
              onPrefillConsumed={onPrefillConsumed}
              onRerunCouncil={handleRerunCouncil}
            />
          </div>
        )}
      </div>
    </Shell>
  );
}
