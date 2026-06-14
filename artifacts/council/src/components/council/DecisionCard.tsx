import { motion } from "framer-motion";
import {
  CheckCircle2, AlertTriangle, ArrowRight, Clock, Brain,
  Shield, Zap, BarChart3
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CouncilSynthesis } from "@workspace/api-client-react";

interface SynthesisExtended extends CouncilSynthesis {
  confidenceScore?: number;
  confidenceLabel?: string;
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
}

interface DecisionCardProps {
  synthesis: CouncilSynthesis;
  estimatedHours: number;
  modelsUsed?: number;
}

export function DecisionCard({ synthesis, estimatedHours, modelsUsed = 3 }: DecisionCardProps) {
  const s = synthesis as SynthesisExtended;
  const exec = s.executiveSummary;
  const qQuality = s.questionQuality;

  const confidenceScore = typeof s.confidenceScore === "number"
    ? s.confidenceScore
    : Math.min(95, Math.max(40, 60 + (s.agreements?.length ?? 0) * 8));
  const confidenceLabel = typeof s.confidenceLabel === "string"
    ? s.confidenceLabel
    : confidenceScore >= 80 ? "High" : confidenceScore >= 60 ? "Medium" : "Low";
  const riskLevel = s.riskLevel ?? "Medium";

  const confColor = confidenceScore >= 80 ? "text-emerald-600 dark:text-emerald-400"
    : confidenceScore >= 60 ? "text-amber-600 dark:text-amber-400"
    : "text-destructive";
  const riskColor = riskLevel === "Low" ? "text-emerald-600 dark:text-emerald-400"
    : riskLevel === "High" ? "text-destructive"
    : "text-amber-600 dark:text-amber-400";

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/5 to-card overflow-hidden shadow-sm"
    >
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary via-accent to-emerald-500 rounded-t-xl" style={{ position: "relative" }} />

      <div className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10">
            <Zap className="h-3.5 w-3.5 text-primary" />
          </div>
          <span className="text-sm font-semibold text-foreground">Executive Decision Card</span>
          <span className="text-xs text-muted-foreground/70 ml-auto">30-second read</span>
        </div>

        {exec && (
          <div className="mb-4 p-3.5 rounded-lg bg-card border border-border/60">
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Council Recommendation
            </div>
            <p className="text-sm font-medium text-foreground leading-snug">{exec.recommendation}</p>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <Metric
            icon={Shield}
            label="Confidence"
            value={`${confidenceScore}/100`}
            sub={confidenceLabel}
            className={confColor}
          />
          <Metric
            icon={AlertTriangle}
            label="Risk"
            value={riskLevel}
            className={riskColor}
          />
          <Metric
            icon={Brain}
            label="Models"
            value={String(modelsUsed)}
            sub="consulted"
          />
          <Metric
            icon={Clock}
            label="Time Saved"
            value={`~${estimatedHours}h`}
            sub="research"
          />
          {qQuality && (
            <Metric
              icon={BarChart3}
              label="Q. Quality"
              value={`${qQuality.score}/100`}
              className={
                qQuality.score >= 80 ? "text-emerald-600 dark:text-emerald-400"
                  : qQuality.score >= 60 ? "text-amber-600 dark:text-amber-400"
                  : "text-destructive"
              }
            />
          )}
          {exec && (
            <div className="col-span-2 sm:col-span-1 flex flex-col gap-1 p-2.5 rounded-lg border border-border/60 bg-card">
              <div className="flex items-center gap-1.5">
                <ArrowRight className="h-3 w-3 text-primary shrink-0" />
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Next Action</span>
              </div>
              <p className="text-xs text-foreground/90 leading-snug line-clamp-2">{exec.nextAction}</p>
            </div>
          )}
        </div>

        {exec?.biggestRisk && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-500/8 border border-amber-200 dark:border-amber-500/20">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider mr-1.5">Watch:</span>
              <span className="text-xs text-foreground/80">{exec.biggestRisk}</span>
            </div>
          </div>
        )}

        {!exec && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2.5 rounded-lg bg-primary/5 border border-primary/20">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
            <p className="text-xs text-foreground/80 line-clamp-2">{s.summary}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Metric({
  icon: Icon, label, value, sub, className,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  className?: string;
}) {
  return (
    <div className="flex flex-col gap-1 p-2.5 rounded-lg border border-border/60 bg-card">
      <div className="flex items-center gap-1.5">
        <Icon className="h-3 w-3 text-muted-foreground/70 shrink-0" />
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
      </div>
      <div className={cn("text-base font-bold font-mono leading-none", className ?? "text-foreground")}>{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground/70">{sub}</div>}
    </div>
  );
}
