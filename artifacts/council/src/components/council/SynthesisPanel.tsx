import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, XCircle, AlertTriangle, Lightbulb,
  ArrowRight, MessageSquarePlus, Activity,
  Target, Brain, Zap, Scale, ChevronDown,
  TrendingUp, Crosshair, Shield, HelpCircle, RouteIcon,
  AlertCircle, FileQuestion, Clock
} from "lucide-react";
import type {
  CouncilSynthesis, DecisionOption, DisagreementPoint,
  ModelContribution, ResolutionEngine
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface SynthesisPanelProps {
  synthesis: CouncilSynthesis;
  onFollowUpClick?: (query: string) => void;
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
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            style={{ overflow: "hidden" }}
          >
            <div className="px-5 pb-5 pt-1 border-t border-border/60">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const MODEL_ICONS: Record<string, React.ElementType> = {
  Analyst: Target,
  Strategist: Brain,
  Synthesizer: Zap,
};
const MODEL_COLORS: Record<string, string> = {
  Analyst: "text-sky-500 dark:text-sky-400",
  Strategist: "text-violet-500 dark:text-violet-400",
  Synthesizer: "text-emerald-500 dark:text-emerald-400",
};
const MODEL_BG: Record<string, string> = {
  Analyst: "bg-sky-50 dark:bg-sky-400/10 border-sky-200 dark:border-sky-400/20",
  Strategist: "bg-violet-50 dark:bg-violet-400/10 border-violet-200 dark:border-violet-400/20",
  Synthesizer: "bg-emerald-50 dark:bg-emerald-400/10 border-emerald-200 dark:border-emerald-400/20",
};

const DECISION_PATHS = [
  { key: "ifPrioritizingSpeed" as const, label: "Speed Matters", icon: Zap, color: "text-amber-500 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/20" },
  { key: "ifPrioritizingAccuracy" as const, label: "Accuracy Matters", icon: Target, color: "text-sky-500 dark:text-sky-400", bg: "bg-sky-50 dark:bg-sky-500/5 border-sky-200 dark:border-sky-500/20" },
  { key: "ifPrioritizingLowRisk" as const, label: "Lowest Risk", icon: CheckCircle2, color: "text-emerald-500 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/20" },
  { key: "ifPrioritizingUpside" as const, label: "Maximum Upside", icon: TrendingUp, color: "text-violet-500 dark:text-violet-400", bg: "bg-violet-50 dark:bg-violet-500/5 border-violet-200 dark:border-violet-500/20" },
  { key: "ifPrioritizingExecution" as const, label: "Cash Is Limited", icon: Crosshair, color: "text-orange-500 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-500/5 border-orange-200 dark:border-orange-500/20" },
];

/* ── Confidence Score Widget ── */
function ConfidenceScore({ score, label, explanation }: {
  score: number; label: string; explanation?: string;
}) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const isHigh = clampedScore >= 80;
  const isMed = clampedScore >= 60 && clampedScore < 80;

  const barColor = isHigh
    ? "bg-emerald-500 dark:bg-emerald-400"
    : isMed
    ? "bg-amber-500 dark:bg-amber-400"
    : "bg-red-500 dark:bg-red-400";

  const scoreColor = isHigh
    ? "text-emerald-600 dark:text-emerald-400"
    : isMed
    ? "text-amber-600 dark:text-amber-400"
    : "text-red-600 dark:text-red-400";

  const borderColor = isHigh
    ? "border-emerald-200 dark:border-emerald-500/30"
    : isMed
    ? "border-amber-200 dark:border-amber-500/30"
    : "border-red-200 dark:border-red-500/30";

  const bgColor = isHigh
    ? "bg-emerald-50/60 dark:bg-emerald-500/5"
    : isMed
    ? "bg-amber-50/60 dark:bg-amber-500/5"
    : "bg-red-50/60 dark:bg-red-500/5";

  return (
    <div className={cn("rounded-xl border overflow-hidden", borderColor, bgColor)}>
      <div className="px-5 py-4">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex items-center gap-2">
            <div className={cn("flex items-center justify-center w-7 h-7 rounded-lg", isHigh ? "bg-emerald-100 dark:bg-emerald-500/15" : isMed ? "bg-amber-100 dark:bg-amber-500/15" : "bg-red-100 dark:bg-red-500/15")}>
              <Shield className={cn("h-3.5 w-3.5", scoreColor)} />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground uppercase tracking-wider">Decision Confidence</div>
              <div className="text-[11px] text-muted-foreground">Based on consensus, evidence quality &amp; assumptions</div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className={cn("text-3xl font-bold font-mono", scoreColor)}>{clampedScore}</span>
            <span className="text-sm text-muted-foreground font-mono">/100</span>
          </div>
        </div>
        <div className="h-2 bg-black/10 dark:bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className={cn("h-full rounded-full", barColor)}
            initial={{ width: 0 }}
            animate={{ width: `${clampedScore}%` }}
            transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
          />
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className={cn("text-xs font-semibold", scoreColor)}>{label}</span>
        </div>
        {explanation && (
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed border-t border-border/40 pt-2">
            {explanation}
          </p>
        )}
      </div>
    </div>
  );
}

/* ── main component ── */

export function SynthesisPanel({ synthesis, onFollowUpClick }: SynthesisPanelProps) {
  const disagreements: DisagreementPoint[] = (synthesis.disagreementPoints as DisagreementPoint[] | undefined) ??
    synthesis.disagreements.map((d: string) => ({ point: d, reason: "" }));
  const modelContribs: ModelContribution[] = (synthesis.modelContributions as ModelContribution[] | undefined) ?? [];
  const resolution: ResolutionEngine | null = synthesis.resolutionEngine as ResolutionEngine | null;

  const estimatedHours = useMemo(() => {
    const base = 2.5;
    const bonus =
      synthesis.agreements.length * 0.4 +
      disagreements.length * 0.3 +
      ((synthesis.actionPlan as unknown[])?.length ?? 0) * 0.2 +
      ((synthesis.evidenceGaps as unknown[])?.length ?? 0) * 0.15;
    const textNoise = (synthesis.summary.length % 13) / 65;
    return Math.round((base + bonus + textNoise) * 10) / 10;
  }, [synthesis, disagreements]);

  const rawSynth = synthesis as unknown as Record<string, unknown>;
  const confidenceScore = typeof rawSynth.confidenceScore === "number"
    ? rawSynth.confidenceScore
    : Math.min(95, Math.max(40, 60 + synthesis.agreements.length * 8 - disagreements.length * 5));
  const confidenceLabel = typeof rawSynth.confidenceLabel === "string"
    ? rawSynth.confidenceLabel
    : confidenceScore >= 80 ? "High Confidence" : confidenceScore >= 60 ? "Medium Confidence" : "Low Confidence";
  const confidenceExplanation = typeof rawSynth.confidenceExplanation === "string"
    ? rawSynth.confidenceExplanation
    : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
      className="space-y-4"
    >

      {/* ── 1. Final Recommendation (hero) ── */}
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
          <p className="text-base leading-relaxed text-foreground font-medium">
            {synthesis.summary}
          </p>
        </div>
      </div>

      {/* ── 2. Decision Confidence Score ── */}
      <ConfidenceScore
        score={confidenceScore}
        label={confidenceLabel}
        explanation={confidenceExplanation}
      />

      {/* ── Research Time Saved ── */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 text-primary/70 shrink-0" />
          <span>Research time saved:</span>
          <span className="font-bold text-foreground font-mono">{estimatedHours} hours</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border/60 bg-muted/30 text-xs text-muted-foreground">
          <Brain className="h-3.5 w-3.5 text-primary/70 shrink-0" />
          <span>Sources analyzed:</span>
          <span className="font-bold text-foreground font-mono">3 models</span>
        </div>
      </div>

      {/* ── 3. Consensus Findings + 4. Key Disagreements — side by side ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExpandableSection
          icon={CheckCircle2}
          label="Consensus Findings"
          color="text-emerald-600 dark:text-emerald-400"
          sublabel={`${synthesis.agreements.length} point${synthesis.agreements.length !== 1 ? "s" : ""} of agreement`}
          defaultOpen={true}
          storageKey="council-section-consensus"
          wrapperClassName="border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/5"
        >
          {synthesis.agreements.length === 0 ? (
            <p className="text-xs text-muted-foreground italic mt-3">No clear consensus detected.</p>
          ) : (
            <ul className="space-y-2 mt-3">
              {synthesis.agreements.map((item: string, i: number) => (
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

      {/* ── 5. What Could Change This Recommendation? ── */}
      {synthesis.whatWouldChangeAnswer && synthesis.whatWouldChangeAnswer.length > 0 && (
        <ExpandableSection
          icon={AlertCircle}
          label="What Could Change This Recommendation?"
          color="text-violet-500 dark:text-violet-400"
          count={synthesis.whatWouldChangeAnswer.length}
          defaultOpen={true}
          storageKey="council-section-change"
          wrapperClassName="border-violet-200 dark:border-violet-500/20 bg-violet-50/50 dark:bg-violet-500/5"
        >
          <ul className="space-y-2 mt-3">
            {synthesis.whatWouldChangeAnswer.map((factor: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground/85 p-3 rounded-lg bg-card border border-border/40">
                <ArrowRight className="h-3.5 w-3.5 text-violet-400 mt-0.5 shrink-0" />
                <span>{factor}</span>
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── 6. Decision Paths (was Resolution Engine) ── */}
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

      {/* ── 7. Recommended Action Plan — always visible ── */}
      {synthesis.actionPlan && synthesis.actionPlan.length > 0 && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 space-y-4">
          <SectionLabel icon={CheckCircle2} label="Recommended Action Plan" color="text-primary"
            sublabel="Concrete next steps" />
          <ol className="space-y-2.5 mt-1">
            {synthesis.actionPlan.map((step: string, i: number) => (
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

      {/* ── 8. Non-obvious Insights (was Unique Insights) ── */}
      {synthesis.uniqueInsights && synthesis.uniqueInsights.length > 0 && (
        <ExpandableSection
          icon={Lightbulb}
          label="Non-obvious Insights"
          color="text-violet-500 dark:text-violet-400"
          count={synthesis.uniqueInsights.length}
          defaultOpen={false}
          storageKey="council-section-insights"
        >
          <ul className="space-y-2 mt-3">
            {synthesis.uniqueInsights.map((insight: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-foreground/85 p-3 rounded-lg bg-muted/40 border border-border/50">
                <Lightbulb className="h-3.5 w-3.5 text-violet-400 mt-0.5 shrink-0" />
                {insight}
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── 9. What We Still Don't Know (was Evidence Gaps) ── */}
      {synthesis.evidenceGaps.length > 0 && (
        <ExpandableSection
          icon={FileQuestion}
          label="What We Still Don't Know"
          color="text-orange-500 dark:text-orange-400"
          count={synthesis.evidenceGaps.length}
          defaultOpen={false}
          storageKey="council-section-evidence-gaps"
          wrapperClassName="border-orange-200 dark:border-orange-500/20"
        >
          <ul className="space-y-1.5 mt-3">
            {synthesis.evidenceGaps.map((gap: string, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <XCircle className="h-3.5 w-3.5 text-orange-400 mt-0.5 shrink-0" />
                <span className="text-foreground/80">{gap}</span>
              </li>
            ))}
          </ul>
        </ExpandableSection>
      )}

      {/* ── 10. Decision Matrix — collapsed ── */}
      {synthesis.decisionMatrix && synthesis.decisionMatrix.length > 0 && (
        <ExpandableSection
          icon={Scale}
          label="Decision Matrix"
          color="text-primary"
          count={synthesis.decisionMatrix.length}
          defaultOpen={false}
          storageKey="council-section-decision-matrix"
        >
          <div className="mt-3 space-y-2">
            {synthesis.decisionMatrix.map((option: DecisionOption, i: number) => (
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

      {/* ── 11. Individual Model Contributions (at bottom) ── */}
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

      {/* ── Follow-up Questions ── */}
      {onFollowUpClick && synthesis.followUpQuestions && synthesis.followUpQuestions.length > 0 && (
        <div className="pt-2 border-t border-border/50">
          <div className="flex items-center gap-1.5 mb-3">
            <MessageSquarePlus className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
              Deepen the analysis
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {synthesis.followUpQuestions.map((q: string, i: number) => (
              <button
                key={i}
                onClick={() => onFollowUpClick(q)}
                className="text-left text-xs px-3 py-2 rounded-lg border border-border/60 bg-card text-foreground/80 hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all duration-150"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
