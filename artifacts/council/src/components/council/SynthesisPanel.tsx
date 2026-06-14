import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  CheckCircle2, XCircle, AlertTriangle, Lightbulb,
  ArrowRight, MessageSquarePlus, Activity,
  Target, Brain, Zap, Scale, ChevronDown,
  TrendingUp, Crosshair, Shield, HelpCircle, RouteIcon,
  AlertCircle, FileQuestion, Clock, TrendingDown,
  ThumbsDown, Info, Gauge, Star, BarChart2,
  BookOpen, MessageCircle, ExternalLink
} from "lucide-react";
import type {
  CouncilSynthesis, DecisionOption, DisagreementPoint,
  ModelContribution, ResolutionEngine
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { ProseToList } from "./ProseToList";

interface SynthesisPanelProps {
  synthesis: CouncilSynthesis;
  onFollowUpClick?: (query: string) => void;
}

/* ── Local extended type for new optional fields ── */
interface SynthesisExtended extends CouncilSynthesis {
  confidenceScore?: number;
  confidenceLabel?: string;
  confidenceExplanation?: string;
  riskLevel?: "Low" | "Medium" | "High";
  executiveSummary?: {
    recommendation: string;
    confidence: string;
    biggestRisk: string;
    nextAction: string;
  };
  questionQuality?: {
    score: number;
    strengths: string[];
    gaps: string[];
  };
  scenarioAnalysis?: {
    bestCase: string;
    expectedCase: string;
    worstCase: string;
  };
  contrarianView?: string;
  benchmarkContext?: string;
}

/* ── helpers ── */

function SectionLabel({ icon: Icon, label, sublabel, color = "text-muted-foreground" }: {
  icon: React.ElementType; label: string; sublabel?: string; color?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className={cn("h-4 w-4 shrink-0", color)} />
      <div>
        <div className="text-sm font-semibold text-foreground">{label}</div>
        {sublabel && <div className="text-xs text-muted-foreground">{sublabel}</div>}
      </div>
    </div>
  );
}

function ExpandableSection({
  label, icon, color, count, sublabel, defaultOpen = false, children,
  storageKey, wrapperClassName, headerClassName,
}: {
  label: string; icon: React.ElementType; color?: string;
  count?: number; sublabel?: string; defaultOpen?: boolean;
  children: React.ReactNode; storageKey?: string;
  wrapperClassName?: string; headerClassName?: string;
}) {
  const [open, setOpen] = useState<boolean>(() => {
    if (storageKey) {
      const saved = localStorage.getItem(storageKey);
      if (saved !== null) return saved === "true";
    }
    return defaultOpen;
  });

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (storageKey) localStorage.setItem(storageKey, String(next));
  };

  return (
    <div className={cn("rounded-xl border border-border bg-card overflow-hidden", wrapperClassName)}>
      <button
        className={cn("w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors", headerClassName)}
        onClick={toggle}
      >
        <div className="flex items-center gap-2.5">
          {(() => { const Icon = icon; return <Icon className={cn("h-4 w-4 shrink-0", color ?? "text-muted-foreground")} />; })()}
          <div className="text-left">
            <span className="text-sm font-medium text-foreground">{label}</span>
            {sublabel && (
              <div className="text-xs text-muted-foreground">{sublabel}</div>
            )}
          </div>
          {count != null && !sublabel && (
            <span className="text-xs text-muted-foreground font-mono">({count})</span>
          )}
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform duration-200 shrink-0",
            open && "rotate-180"
          )}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-4">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ConfidenceScore({ score, label, explanation }: {
  score: number; label: string; explanation?: string;
}) {
  const color =
    score >= 80 ? "text-emerald-600 dark:text-emerald-400"
    : score >= 60 ? "text-amber-600 dark:text-amber-400"
    : "text-destructive";
  const bg =
    score >= 80 ? "bg-emerald-50 dark:bg-emerald-500/8 border-emerald-200 dark:border-emerald-500/25"
    : score >= 60 ? "bg-amber-50 dark:bg-amber-500/8 border-amber-200 dark:border-amber-500/25"
    : "bg-destructive/5 border-destructive/25";
  const barColor =
    score >= 80 ? "bg-emerald-500"
    : score >= 60 ? "bg-amber-500"
    : "bg-destructive";

  return (
    <div className={cn("rounded-xl border p-5 space-y-3", bg)}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Shield className={cn("h-4 w-4", color)} />
          <span className="text-sm font-semibold text-foreground">Decision Confidence</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("text-2xl font-bold font-mono tabular-nums", color)}>{score}</span>
          <span className="text-muted-foreground font-mono">/100</span>
          <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border", color,
            score >= 80 ? "bg-emerald-100/60 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/30"
            : score >= 60 ? "bg-amber-100/60 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/30"
            : "bg-destructive/10 border-destructive/30"
          )}>{label}</span>
        </div>
      </div>
      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
        <motion.div
          className={cn("h-full rounded-full", barColor)}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
        />
      </div>
      {explanation && (
        <div className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 opacity-60" />
          <span>{explanation}</span>
        </div>
      )}
    </div>
  );
}

/* ── Model icon/color maps ── */
const MODEL_ICONS: Record<string, React.ElementType> = {
  Analyst: Target,
  Strategist: TrendingUp,
  Synthesizer: Zap,
};
const MODEL_COLORS: Record<string, string> = {
  Analyst: "text-blue-500",
  Strategist: "text-violet-500",
  Synthesizer: "text-amber-500",
};
const MODEL_BG: Record<string, string> = {
  Analyst: "bg-blue-50/50 dark:bg-blue-500/5 border-blue-200 dark:border-blue-500/20",
  Strategist: "bg-violet-50/50 dark:bg-violet-500/5 border-violet-200 dark:border-violet-500/20",
  Synthesizer: "bg-amber-50/50 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/20",
};

/* ── Decision path config ── */
const DECISION_PATHS = [
  { key: "ifPrioritizingSpeed" as const, label: "Speed", icon: Zap, color: "text-amber-500", bg: "bg-amber-50/50 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/20" },
  { key: "ifPrioritizingAccuracy" as const, label: "Accuracy", icon: Crosshair, color: "text-blue-500", bg: "bg-blue-50/50 dark:bg-blue-500/5 border-blue-200 dark:border-blue-500/20" },
  { key: "ifPrioritizingLowRisk" as const, label: "Low Risk", icon: Shield, color: "text-emerald-500", bg: "bg-emerald-50/50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20" },
  { key: "ifPrioritizingUpside" as const, label: "Upside", icon: TrendingUp, color: "text-violet-500", bg: "bg-violet-50/50 dark:bg-violet-500/5 border-violet-200 dark:border-violet-500/20" },
  { key: "ifPrioritizingExecution" as const, label: "Execution", icon: Crosshair, color: "text-primary", bg: "bg-primary/5 border-primary/20" },
] as const;

/* ── Follow-up question category parser ── */
const FU_CATEGORIES: Record<string, { color: string; bg: string; border: string; label: string }> = {
  CONFLICT: { color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-500/25", label: "Conflict" },
  ASSUMPTION: { color: "text-violet-700 dark:text-violet-400", bg: "bg-violet-50 dark:bg-violet-500/10", border: "border-violet-200 dark:border-violet-500/25", label: "Assumption" },
  EVIDENCE: { color: "text-blue-700 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/25", label: "Evidence" },
  SCENARIO: { color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/25", label: "Scenario" },
};

function parseFollowUpQuestion(q: string): { category: string | null; text: string } {
  const match = q.match(/^(CONFLICT|ASSUMPTION|EVIDENCE|SCENARIO):\s*(.*)/s);
  if (match) return { category: match[1], text: match[2].replace(/^\[|\]$/g, "").trim() };
  return { category: null, text: q };
}

/* ── Question Quality chip categories ── */
const QQ_MISSING_CATEGORIES = [
  { key: "constraints", label: "Missing constraints", color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/10", border: "border-amber-200 dark:border-amber-500/20" },
  { key: "budget", label: "Missing budget/timeline", color: "text-orange-700 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-500/10", border: "border-orange-200 dark:border-orange-500/20" },
  { key: "goals", label: "Missing goals", color: "text-blue-700 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-500/10", border: "border-blue-200 dark:border-blue-500/20" },
  { key: "stakeholders", label: "Missing stakeholders", color: "text-violet-700 dark:text-violet-400", bg: "bg-violet-50 dark:bg-violet-500/10", border: "border-violet-200 dark:border-violet-500/20" },
];

function classifyGap(gap: string): string {
  const lower = gap.toLowerCase();
  if (lower.includes("budget") || lower.includes("cost") || lower.includes("time") || lower.includes("deadline") || lower.includes("timeline")) return "budget";
  if (lower.includes("goal") || lower.includes("objective") || lower.includes("success") || lower.includes("metric")) return "goals";
  if (lower.includes("stakeholder") || lower.includes("team") || lower.includes("decision maker") || lower.includes("approver")) return "stakeholders";
  return "constraints";
}

/* ── main component ── */

export function SynthesisPanel({ synthesis, onFollowUpClick }: SynthesisPanelProps) {
  const [, setLocation] = useLocation();
  const s = synthesis as SynthesisExtended;

  const disagreements: DisagreementPoint[] = (s.disagreementPoints as DisagreementPoint[] | undefined) ??
    s.disagreements.map((d: string) => ({ point: d, reason: "" }));
  const modelContribs: ModelContribution[] = (s.modelContributions as ModelContribution[] | undefined) ?? [];
  const resolution: ResolutionEngine | null = s.resolutionEngine as ResolutionEngine | null;

  const { estimatedHours, estimatedLabel } = useMemo(() => {
    // ── Factor 1: model analysis base ────────────────────────────────────────
    // 3 models running parallel research, each ~45 min of focused work
    const modelBase = 3 * 0.75; // 2.25h

    // ── Factor 2: consensus/conflict depth ───────────────────────────────────
    // Each agreement took ~20 min to confirm across sources
    // Each conflict took ~30 min to research competing positions
    const consensusWork = s.agreements.length * 0.33;
    const conflictWork  = disagreements.length * 0.5;

    // ── Factor 3: action plan research ───────────────────────────────────────
    // Each concrete step required validating feasibility (~12 min)
    const actionWork = ((s.actionPlan as unknown[])?.length ?? 0) * 0.2;

    // ── Factor 4: evidence gaps investigated ────────────────────────────────
    // Each gap = an area that was searched but came up short (~15 min)
    const gapWork = ((s.evidenceGaps as unknown[])?.length ?? 0) * 0.25;

    // ── Factor 5: unique / non-obvious insights ──────────────────────────────
    // Finding something non-obvious requires deeper digging (~20 min each)
    const insightWork = ((s.uniqueInsights as unknown[])?.length ?? 0) * 0.33;

    // ── Factor 6: total text volume ──────────────────────────────────────────
    // More text = more source material synthesised; cap contribution at 1.5h
    const totalChars =
      (s.summary?.length ?? 0) +
      (s.conflictAnalysis?.length ?? 0) +
      s.agreements.join("").length +
      disagreements.map((d) => d.point + (d.reason ?? "")).join("").length;
    const textWork = Math.min(1.5, totalChars / 2800);

    // ── Factor 7: premium analysis sections ─────────────────────────────────
    // Each rich section (scenarios, contrarian, benchmark) adds depth
    const execSummaryBonus    = s.executiveSummary  ? 0.15 : 0;
    const scenarioBonus       = s.scenarioAnalysis  ? 0.5  : 0;
    const contrarianBonus     = s.contrarianView    ? 0.33 : 0;
    const benchmarkBonus      = s.benchmarkContext  ? 0.25 : 0;
    const sectionWork = execSummaryBonus + scenarioBonus + contrarianBonus + benchmarkBonus;

    const raw = modelBase + consensusWork + conflictWork + actionWork +
                gapWork + insightWork + textWork + sectionWork;

    // Clamp to [0.5h, 8h] and round to nearest 0.5h for clean display
    const clamped = Math.max(0.5, Math.min(8, raw));
    const rounded = Math.round(clamped * 2) / 2;

    // Human-readable label
    const label = rounded < 1
      ? `${Math.round(rounded * 60)}m`
      : rounded % 1 === 0
        ? `${rounded}h`
        : `${rounded}h`;

    return { estimatedHours: rounded, estimatedLabel: label };
  }, [s, disagreements]);

  const confidenceScore = typeof s.confidenceScore === "number"
    ? s.confidenceScore
    : (() => {
        // Multi-factor fallback when backend doesn't supply a score
        const totalPoints = s.agreements.length + disagreements.length;

        // Factor 1: agreement ratio — what share of resolved points were agreements
        const agreementRatio = totalPoints > 0 ? s.agreements.length / totalPoints : 0.5;
        const agreementBonus = (agreementRatio - 0.5) * 20; // –10 → +10

        // Factor 2: absolute conflict count — each conflict signals genuine uncertainty
        const conflictPenalty = Math.min(disagreements.length * 5, 20);

        // Factor 3: evidence gaps — missing evidence directly limits certainty
        const gapPenalty = Math.min(((s.evidenceGaps as unknown[])?.length ?? 0) * 4, 16);

        // Factor 4: "what would change this" entries — more = less settled conclusion
        const changePenalty = Math.min(((s.whatWouldChangeAnswer as unknown[])?.length ?? 0) * 3, 12);

        // Factor 5: action plan presence — a clear plan implies the council resolved enough to act
        const actionBonus = ((s.actionPlan as unknown[])?.length ?? 0) >= 3 ? 5 : 0;

        // Factor 6: strong consensus threshold
        const consensusBonus = s.agreements.length >= 5 ? 6 : s.agreements.length >= 3 ? 2 : 0;

        const raw = 75 + agreementBonus + consensusBonus + actionBonus
                      - conflictPenalty - gapPenalty - changePenalty;
        return Math.round(Math.min(96, Math.max(35, raw)));
      })();
  const confidenceLabel = typeof s.confidenceLabel === "string"
    ? s.confidenceLabel
    : confidenceScore >= 80 ? "High Confidence" : confidenceScore >= 60 ? "Medium Confidence" : "Low Confidence";
  const confidenceExplanation = typeof s.confidenceExplanation === "string"
    ? s.confidenceExplanation
    : undefined;

  const riskLevel = s.riskLevel;
  const riskColor = riskLevel === "Low" ? "text-emerald-600 dark:text-emerald-400"
    : riskLevel === "High" ? "text-destructive"
    : "text-amber-600 dark:text-amber-400";
  const riskBg = riskLevel === "Low" ? "bg-emerald-50 dark:bg-emerald-500/8 border-emerald-200 dark:border-emerald-500/20"
    : riskLevel === "High" ? "bg-destructive/5 border-destructive/20"
    : "bg-amber-50 dark:bg-amber-500/8 border-amber-200 dark:border-amber-500/20";

  const execSummary = s.executiveSummary;
  const qQuality = s.questionQuality;
  const scenarios = s.scenarioAnalysis;
  const contrarianView = s.contrarianView;
  const benchmarkContext = s.benchmarkContext;

  const handleFollowUpNavigate = (question: string) => {
    const params = new URLSearchParams({ q: question });
    setLocation(`/?${params.toString()}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
      className="space-y-4"
    >

      {/* ── Executive Summary (30-second read) ── */}
      {execSummary && (
        <ExpandableSection
          icon={BookOpen}
          label="Executive Summary"
          sublabel="30-second read — everything you need to decide"
          defaultOpen={true}
          storageKey="council-section-exec-summary"
          wrapperClassName="border-primary/30 bg-primary/5"
          headerClassName="bg-primary/5"
        >
          <div className="space-y-3 mt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-card border border-border/60">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Recommendation</div>
                  <p className="text-xs text-foreground leading-relaxed">{execSummary.recommendation}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-card border border-border/60">
                <Shield className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Confidence</div>
                  <p className="text-xs text-foreground leading-relaxed">{execSummary.confidence} · {confidenceScore}/100</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50/60 dark:bg-amber-500/8 border border-amber-200 dark:border-amber-500/20">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Biggest Risk</div>
                  <p className="text-xs text-foreground leading-relaxed">{execSummary.biggestRisk}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-card border border-border/60">
                <ArrowRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Next Action</div>
                  <p className="text-xs text-foreground leading-relaxed">{execSummary.nextAction}</p>
                </div>
              </div>
            </div>
          </div>
        </ExpandableSection>
      )}

      {/* ── Final Recommendation (hero) ── */}
      <div className="relative rounded-xl border border-primary/30 bg-card overflow-hidden shadow-sm">
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary via-accent to-emerald-500" />
        <div className="px-6 py-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
              <Activity className="h-4 w-4 text-primary" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">Final Recommendation</div>
              <div className="text-xs text-muted-foreground">Council verdict — decision-ready</div>
            </div>
          </div>
          <ProseToList text={s.summary} threshold={200} className="text-base font-medium" />
        </div>
      </div>

      {/* ── Decision Confidence Score ── */}
      <ConfidenceScore
        score={confidenceScore}
        label={confidenceLabel}
        explanation={confidenceExplanation}
      />

      {/* ── Trust / Value Metrics ── */}
      <div className="flex flex-wrap gap-2">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 text-primary/70 shrink-0" />
          <span>Research saved:</span>
          <span className="font-bold text-foreground font-mono">{estimatedLabel}</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
          <Brain className="h-3.5 w-3.5 text-primary/70 shrink-0" />
          <span>Models consulted:</span>
          <span className="font-bold text-foreground font-mono">3</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/5 text-xs text-muted-foreground">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span>Consensus points:</span>
          <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">{s.agreements.length}</span>
        </div>
        {riskLevel && (
          <div className={cn("flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs", riskBg, riskColor)}>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="text-muted-foreground">Risk:</span>
            <span className="font-bold font-mono">{riskLevel}</span>
          </div>
        )}
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
          <Gauge className="h-3.5 w-3.5 text-primary/70 shrink-0" />
          <span>Confidence:</span>
          <span className="font-bold text-foreground font-mono">{confidenceScore}/100</span>
        </div>
        {qQuality && (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
            <BarChart2 className="h-3.5 w-3.5 text-primary/70 shrink-0" />
            <span>Q. Quality:</span>
            <span className={cn("font-bold font-mono",
              qQuality.score >= 80 ? "text-emerald-600 dark:text-emerald-400"
              : qQuality.score >= 60 ? "text-amber-600 dark:text-amber-400"
              : "text-destructive"
            )}>{qQuality.score}/100</span>
          </div>
        )}
      </div>

      {/* ── Consensus Findings + Key Disagreements side by side ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExpandableSection
          icon={CheckCircle2}
          label="Consensus Findings"
          color="text-emerald-600 dark:text-emerald-400"
          sublabel={`${s.agreements.length} point${s.agreements.length !== 1 ? "s" : ""} of agreement`}
          defaultOpen={true}
          storageKey="council-section-consensus"
          wrapperClassName="border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/5"
        >
          {s.agreements.length === 0 ? (
            <p className="text-xs text-muted-foreground italic mt-3">No clear consensus detected.</p>
          ) : (
            <ul className="space-y-2 mt-3">
              {s.agreements.map((item: string, i: number) => (
                <li key={i} className="flex items-start gap-2 text-sm text-foreground/85">
                  <span className="text-emerald-500 dark:text-emerald-400 mt-1 shrink-0">✓</span>
                  {item}
                </li>
              ))}
            </ul>
          )}
        </ExpandableSection>

        <ExpandableSection
          icon={AlertTriangle}
          label="Key Disagreements"
          color="text-amber-600 dark:text-amber-400"
          sublabel={`${disagreements.length} point${disagreements.length !== 1 ? "s" : ""} of conflict`}
          defaultOpen={true}
          storageKey="council-section-disagreements"
          wrapperClassName="border-amber-200 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-500/5"
        >
          {disagreements.length === 0 ? (
            <p className="text-xs text-muted-foreground italic mt-3">Models are largely aligned.</p>
          ) : (
            <ul className="space-y-3 mt-3">
              {disagreements.map((d, i) => (
                <li key={i} className="space-y-1">
                  <p className="text-sm font-medium text-foreground/90">{d.point}</p>
                  {d.reason && (
                    <p className="text-xs text-amber-700 dark:text-amber-400/80 leading-snug">
                      <span className="font-mono font-semibold">Why: </span>{d.reason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ExpandableSection>
      </div>

      {/* ── What Could Change This Recommendation? ── */}
      {s.whatWouldChangeAnswer && s.whatWouldChangeAnswer.length > 0 && (
        <ExpandableSection
          icon={AlertCircle}
          label="What Could Change This Recommendation?"
          color="text-violet-500 dark:text-violet-400"
          count={s.whatWouldChangeAnswer.length}
          defaultOpen={true}
          storageKey="council-section-change"
          wrapperClassName="border-violet-200 dark:border-violet-500/20 bg-violet-50/50 dark:bg-violet-500/5"
        >
          <ul className="space-y-2 mt-3">
            {s.whatWouldChangeAnswer.map((factor: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground/85 p-3 rounded-lg bg-card border border-border/40">
                <ArrowRight className="h-3.5 w-3.5 text-violet-400 mt-0.5 shrink-0" />
                <span>{factor}</span>
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── Scenario Analysis (Best / Expected / Worst) ── */}
      {scenarios && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border/60 bg-muted/20">
            <SectionLabel icon={BarChart2} label="Scenario Analysis" color="text-primary"
              sublabel="Best, expected, and worst case projections" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-border/60">
            <div className="p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Best Case</span>
              </div>
              <p className="text-xs text-foreground/80 leading-relaxed">{scenarios.bestCase}</p>
            </div>
            <div className="p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-semibold text-primary">Expected Case</span>
              </div>
              <p className="text-xs text-foreground/80 leading-relaxed">{scenarios.expectedCase}</p>
            </div>
            <div className="p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <TrendingDown className="h-3.5 w-3.5 text-destructive" />
                <span className="text-xs font-semibold text-destructive">Worst Case</span>
              </div>
              <p className="text-xs text-foreground/80 leading-relaxed">{scenarios.worstCase}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Contrarian View ── */}
      {contrarianView && (
        <div className="rounded-xl border border-amber-300/60 dark:border-amber-500/25 bg-amber-50/40 dark:bg-amber-500/5 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-amber-200/60 dark:border-amber-500/20 bg-amber-50/60 dark:bg-amber-500/8">
            <SectionLabel icon={ThumbsDown} label="Strongest Argument Against"
              sublabel="Why a well-reasoned critic would disagree"
              color="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-foreground/85 leading-relaxed">{contrarianView}</p>
          </div>
        </div>
      )}

      {/* ── Decision Paths ── */}
      {resolution && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60 bg-muted/20">
            <SectionLabel icon={RouteIcon} label="Decision Paths" color="text-primary"
              sublabel="Choose your path based on what matters most" />
            {resolution.conflictSource && (
              <p className="text-xs text-muted-foreground mt-2 ml-6">
                <span className="font-mono text-amber-600 dark:text-amber-400">Core tension: </span>
                {resolution.conflictSource}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {DECISION_PATHS.map(({ key, label, icon: Icon, color, bg }) => {
              const value = resolution[key];
              if (!value) return null;
              return (
                <div key={key} className={cn("p-3.5 rounded-lg border space-y-2", bg)}>
                  <div className="flex items-center gap-1.5">
                    <Icon className={cn("h-3.5 w-3.5", color)} />
                    <span className="text-xs font-semibold text-foreground">If {label}</span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{value}</p>
                </div>
              );
            })}
          </div>
          {resolution.clarificationQuestions && resolution.clarificationQuestions.length > 0 && (
            <div className="px-5 py-4 border-t border-border/60 bg-muted/10">
              <div className="flex items-center gap-1.5 mb-3">
                <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
                  Key clarifying questions
                </span>
              </div>
              <ul className="space-y-1.5">
                {resolution.clarificationQuestions.map((q: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-foreground/80">
                    <span className="text-muted-foreground font-mono shrink-0 mt-0.5">{i + 1}.</span>
                    {q}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ── Recommended Action Plan ── */}
      {s.actionPlan && s.actionPlan.length > 0 && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 space-y-4">
          <SectionLabel icon={CheckCircle2} label="Recommended Action Plan" color="text-primary"
            sublabel="Concrete next steps" />
          <ol className="space-y-2.5 mt-1">
            {s.actionPlan.map((step: string, i: number) => (
              <li key={i} className="flex items-start gap-3">
                <div className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-primary/15 text-primary text-xs font-mono font-semibold border border-primary/20">
                  {i + 1}
                </div>
                <p className="text-sm text-foreground/90 leading-relaxed pt-0.5">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* ── Benchmark Context ── */}
      {benchmarkContext && (
        <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl border border-border/60 bg-muted/20">
          <Star className="h-4 w-4 text-primary/60 shrink-0 mt-0.5" />
          <div>
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Industry Benchmark</div>
            <p className="text-xs text-foreground/80 leading-relaxed">{benchmarkContext}</p>
          </div>
        </div>
      )}

      {/* ── Non-obvious Insights (collapsed by default) ── */}
      {s.uniqueInsights && s.uniqueInsights.length > 0 && (
        <ExpandableSection
          icon={Lightbulb}
          label="Non-obvious Insights"
          color="text-violet-500 dark:text-violet-400"
          count={s.uniqueInsights.length}
          defaultOpen={false}
          storageKey="council-section-insights"
        >
          <ul className="space-y-2 mt-3">
            {s.uniqueInsights.map((insight: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground/85 p-3 rounded-lg bg-muted/40 border border-border/50">
                <Lightbulb className="h-3.5 w-3.5 text-violet-400 mt-0.5 shrink-0" />
                {insight}
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── What We Still Don't Know (collapsed by default) ── */}
      {s.evidenceGaps.length > 0 && (
        <ExpandableSection
          icon={FileQuestion}
          label="What We Still Don't Know"
          color="text-orange-500 dark:text-orange-400"
          count={s.evidenceGaps.length}
          defaultOpen={false}
          storageKey="council-section-evidence-gaps"
          wrapperClassName="border-orange-200 dark:border-orange-500/20"
        >
          <ul className="space-y-1.5 mt-3">
            {s.evidenceGaps.map((gap: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <XCircle className="h-3.5 w-3.5 text-orange-400 mt-0.5 shrink-0" />
                <span className="text-foreground/80">{gap}</span>
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── Question Quality Score (enhanced, collapsed by default) ── */}
      {qQuality && (
        <ExpandableSection
          icon={Gauge}
          label={`Question Quality: ${qQuality.score}/100`}
          sublabel="How well-defined your question was — better questions → better answers"
          defaultOpen={false}
          storageKey="council-section-question-quality"
        >
          <div className="mt-3 space-y-4">
            <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all",
                  qQuality.score >= 80 ? "bg-emerald-500" : qQuality.score >= 60 ? "bg-amber-500" : "bg-destructive"
                )}
                style={{ width: `${qQuality.score}%` }}
              />
            </div>

            {/* Missing context chips */}
            {qQuality.gaps.length > 0 && (
              <div>
                <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Context gaps detected</div>
                <div className="flex flex-wrap gap-2 mb-3">
                  {qQuality.gaps.map((gap: string, i: number) => {
                    const cat = QQ_MISSING_CATEGORIES.find((c) => c.key === classifyGap(gap)) ?? QQ_MISSING_CATEGORIES[0];
                    return (
                      <span key={i} className={cn("text-[11px] font-medium px-2.5 py-1 rounded-full border", cat.bg, cat.border, cat.color)}>
                        {cat.label}
                      </span>
                    );
                  })}
                </div>
                <ul className="space-y-1.5">
                  {qQuality.gaps.map((g: string, i: number) => (
                    <li key={i} className="text-xs text-foreground/80 flex items-start gap-1.5">
                      <AlertTriangle className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {qQuality.strengths.length > 0 && (
              <div>
                <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1.5">✓ What worked well</div>
                <ul className="space-y-1">
                  {qQuality.strengths.map((str: string, i: number) => (
                    <li key={i} className="text-xs text-foreground/80 flex items-start gap-1.5">
                      <CheckCircle2 className="h-3 w-3 text-emerald-500 mt-0.5 shrink-0" />
                      {str}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {qQuality.gaps.length > 0 && (
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                <div className="text-[10px] font-semibold text-primary uppercase tracking-wider mb-1.5">💡 How to improve next time</div>
                <p className="text-xs text-foreground/80">Add specific constraints, budget range, timeline, success metrics, and who else is involved in the decision. More context → higher confidence scores.</p>
              </div>
            )}
          </div>
        </ExpandableSection>
      )}

      {/* ── Decision Matrix (collapsed by default) ── */}
      {s.decisionMatrix && s.decisionMatrix.length > 0 && (
        <ExpandableSection
          icon={Scale}
          label="Decision Matrix"
          color="text-primary"
          count={s.decisionMatrix.length}
          defaultOpen={false}
          storageKey="council-section-decision-matrix"
        >
          <div className="mt-3 space-y-2">
            {s.decisionMatrix.map((option: DecisionOption, i: number) => (
              <div key={i} className="flex gap-3 p-3 rounded-lg border border-border/60 bg-muted/20">
                <div className="shrink-0">
                  <span className="text-xs font-mono text-primary/80 font-medium">{option.condition}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-foreground mb-0.5">→ {option.recommendation}</div>
                  <div className="text-xs text-muted-foreground leading-relaxed">{option.rationale}</div>
                </div>
              </div>
            ))}
          </div>
        </ExpandableSection>
      )}

      {/* ── Individual Model Contributions (collapsed by default) ── */}
      {modelContribs.length > 0 && (
        <ExpandableSection
          icon={Brain}
          label="Individual Model Perspectives"
          color="text-muted-foreground"
          sublabel="Raw contributions from each expert model"
          defaultOpen={false}
          storageKey="council-section-model-contribs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
            {modelContribs.map((mc) => {
              const Icon = MODEL_ICONS[mc.modelLabel] ?? Brain;
              return (
                <div key={mc.modelLabel} className={cn("rounded-xl border p-4 space-y-2.5", MODEL_BG[mc.modelLabel] ?? "bg-muted/30 border-border")}>
                  <div className="flex items-center gap-2">
                    <Icon className={cn("h-4 w-4 shrink-0", MODEL_COLORS[mc.modelLabel] ?? "text-muted-foreground")} />
                    <div>
                      <div className="text-xs font-semibold text-foreground">{mc.modelLabel}</div>
                      <div className="text-[11px] text-muted-foreground">{mc.keyStrength}</div>
                    </div>
                  </div>
                  <p className="text-xs text-foreground/85 leading-relaxed">{mc.uniqueInsight}</p>
                </div>
              );
            })}
          </div>
        </ExpandableSection>
      )}

      {/* ── Follow-up Intelligence — clickable cards navigate to new session ── */}
      {s.followUpQuestions && s.followUpQuestions.length > 0 && (
        <div className="pt-2 border-t border-border/50">
          <div className="flex items-center gap-2 mb-3">
            <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-mono">
              Suggested follow-up questions
            </span>
            <span className="text-[10px] text-muted-foreground/60">— click to start a new council</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {s.followUpQuestions.map((q: string, i: number) => {
              const { category, text } = parseFollowUpQuestion(q);
              const style = category ? FU_CATEGORIES[category] : null;
              return (
                <button
                  key={i}
                  onClick={() => handleFollowUpNavigate(text)}
                  className={cn(
                    "group text-left text-xs px-3 py-2.5 rounded-lg border transition-all duration-150 flex items-start gap-2",
                    style
                      ? cn(style.bg, style.border, style.color, "hover:brightness-95")
                      : "border-border/60 bg-card text-foreground/80 hover:text-primary hover:border-primary/30 hover:bg-primary/5"
                  )}
                >
                  <div className="flex-1">
                    {style && (
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider mr-1.5 opacity-70", style.color)}>
                        {style.label}:
                      </span>
                    )}
                    {text}
                  </div>
                  <ExternalLink className="h-3 w-3 shrink-0 mt-0.5 opacity-0 group-hover:opacity-60 transition-opacity" />
                </button>
              );
            })}
          </div>
          {onFollowUpClick && (
            <div className="mt-3 pt-3 border-t border-border/40">
              <div className="flex items-center gap-2 mb-2">
                <MessageSquarePlus className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider font-mono">
                  Or ask within this session
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {s.followUpQuestions.slice(0, 2).map((q: string, i: number) => {
                  const { category, text } = parseFollowUpQuestion(q);
                  const style = category ? FU_CATEGORIES[category] : null;
                  return (
                    <button
                      key={i}
                      onClick={() => onFollowUpClick(text)}
                      className={cn(
                        "text-left text-xs px-3 py-2 rounded-lg border transition-all duration-150 max-w-xs",
                        style
                          ? cn(style.bg, style.border, style.color, "hover:brightness-95")
                          : "border-border/60 bg-card text-foreground/80 hover:text-primary hover:border-primary/30 hover:bg-primary/5"
                      )}
                    >
                      {style && (
                        <span className={cn("text-[10px] font-bold uppercase tracking-wider mr-1.5 opacity-70", style.color)}>
                          {style.label}:
                        </span>
                      )}
                      {text}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

    </motion.div>
  );
}
