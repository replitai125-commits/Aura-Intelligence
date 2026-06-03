import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, XCircle, AlertTriangle, Lightbulb,
  ArrowRight, FileQuestion, MessageSquarePlus, Activity,
  Target, Brain, Zap, Scale, ChevronDown,
  TrendingUp, Crosshair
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

const RESOLUTION_PATHS = [
  { key: "ifPrioritizingSpeed" as const, label: "Speed", icon: Zap, color: "text-amber-500 dark:text-amber-400" },
  { key: "ifPrioritizingAccuracy" as const, label: "Accuracy", icon: Target, color: "text-sky-500 dark:text-sky-400" },
  { key: "ifPrioritizingLowRisk" as const, label: "Low Risk", icon: CheckCircle2, color: "text-emerald-500 dark:text-emerald-400" },
  { key: "ifPrioritizingUpside" as const, label: "Upside", icon: TrendingUp, color: "text-violet-500 dark:text-violet-400" },
  { key: "ifPrioritizingExecution" as const, label: "Execution", icon: Crosshair, color: "text-orange-500 dark:text-orange-400" },
];

/* ── main component ── */

export function SynthesisPanel({ synthesis, onFollowUpClick }: SynthesisPanelProps) {
  const disagreements: DisagreementPoint[] = (synthesis.disagreementPoints as DisagreementPoint[] | undefined) ??
    synthesis.disagreements.map((d: string) => ({ point: d, reason: "" }));
  const modelContribs: ModelContribution[] = (synthesis.modelContributions as ModelContribution[] | undefined) ?? [];
  const resolution: ResolutionEngine | null = synthesis.resolutionEngine as ResolutionEngine | null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
      className="space-y-4"
    >

      {/* ── A. Council Summary (hero) — always expanded ── */}
      <div className="relative rounded-xl border border-primary/30 bg-card overflow-hidden shadow-sm">
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary via-accent to-emerald-500" />
        <div className="px-6 py-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
              <Activity className="h-4 w-4 text-primary" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">Council Summary</div>
              <div className="text-xs text-muted-foreground">Synthesized answer</div>
            </div>
          </div>
          <p className="text-base leading-relaxed text-foreground font-medium">
            {synthesis.summary}
          </p>
        </div>
      </div>

      {/* ── B. Agreement Map + C. Conflict Analysis — collapsed by default ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ExpandableSection
          icon={CheckCircle2}
          label="Agreement Map"
          color="text-emerald-600 dark:text-emerald-400"
          sublabel={`${synthesis.agreements.length} consensus point${synthesis.agreements.length !== 1 ? "s" : ""}`}
          defaultOpen={false}
          storageKey="council-section-agreement"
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
          label="Conflict Analysis"
          color="text-amber-600 dark:text-amber-400"
          sublabel={`${disagreements.length} disagreement${disagreements.length !== 1 ? "s" : ""}`}
          defaultOpen={false}
          storageKey="council-section-conflict"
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
                      <span className="font-mono">Why: </span>{d.reason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ExpandableSection>
      </div>

      {/* ── D. Unique Model Contributions ── */}
      {modelContribs.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground px-1">
            Unique Model Contributions
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
        </div>
      )}

      {/* ── E. Unique Insights ── */}
      {synthesis.uniqueInsights && synthesis.uniqueInsights.length > 0 && (
        <ExpandableSection
          icon={Lightbulb}
          label="Unique Insights"
          color="text-violet-500 dark:text-violet-400"
          count={synthesis.uniqueInsights.length}
          storageKey="council-section-unique-insights"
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

      {/* ── F. Resolution Engine ── */}
      {resolution && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60 bg-muted/20">
            <SectionLabel icon={Scale} label="Resolution Engine" color="text-primary"
              sublabel="Structured paths through disagreement" />
            {resolution.conflictSource && (
              <p className="text-xs text-muted-foreground mt-2 ml-6">
                <span className="font-mono text-amber-600 dark:text-amber-400">Conflict: </span>
                {resolution.conflictSource}
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border/40">
            {RESOLUTION_PATHS.map(({ key, label, icon: Icon, color }) => {
              const value = resolution[key];
              if (!value) return null;
              return (
                <div key={key} className="p-4 bg-card space-y-2">
                  <div className="flex items-center gap-1.5">
                    <Icon className={cn("h-3.5 w-3.5", color)} />
                    <span className="text-xs font-semibold text-foreground">If: {label}</span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed">{value}</p>
                </div>
              );
            })}
          </div>
          {resolution.clarificationQuestions && resolution.clarificationQuestions.length > 0 && (
            <div className="px-5 py-4 border-t border-border/60 bg-muted/10">
              <div className="flex items-center gap-1.5 mb-3">
                <FileQuestion className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider font-mono">
                  Clarification questions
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

      {/* ── G. Decision Matrix — collapsed by default ── */}
      {synthesis.decisionMatrix && synthesis.decisionMatrix.length > 0 && (
        <ExpandableSection
          icon={ArrowRight}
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

      {/* ── H. Action Plan — always expanded ── */}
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

      {/* ── Evidence Gaps & Variables — collapsed by default ── */}
      {(synthesis.evidenceGaps.length > 0 || synthesis.whatWouldChangeAnswer.length > 0) && (
        <ExpandableSection
          icon={FileQuestion}
          label="Evidence Gaps & Variables"
          color="text-orange-500 dark:text-orange-400"
          count={synthesis.evidenceGaps.length + synthesis.whatWouldChangeAnswer.length}
          defaultOpen={false}
          storageKey="council-section-evidence-gaps"
        >
          <div className="space-y-5 mt-3">
            {synthesis.evidenceGaps.length > 0 && (
              <div>
                <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">Evidence Gaps</div>
                <ul className="space-y-1.5">
                  {synthesis.evidenceGaps.map((gap: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <XCircle className="h-3.5 w-3.5 text-orange-400 mt-0.5 shrink-0" />
                      <span className="text-foreground/80">{gap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {synthesis.whatWouldChangeAnswer.length > 0 && (
              <div>
                <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">What would change the answer?</div>
                <ul className="space-y-1.5">
                  {synthesis.whatWouldChangeAnswer.map((factor: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <ArrowRight className="h-3.5 w-3.5 text-primary/60 mt-0.5 shrink-0" />
                      <span className="text-foreground/80">{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </ExpandableSection>
      )}

      {/* ── Follow-up Questions ── */}
      {onFollowUpClick && synthesis.followUpQuestions && synthesis.followUpQuestions.length > 0 && (
        <div className="pt-2 border-t border-border/50">
          <div className="flex items-center gap-1.5 mb-3">
            <MessageSquarePlus className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">
              Ask a follow-up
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
