import { Search, Target, Lightbulb, Scale, CheckSquare, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ModeBadgeProps = {
  mode: string;
  className?: string;
};

export const modeConfig: Record<string, { label: string; icon: React.ElementType; colorClass: string }> = {
  factual_verification: {
    label: "Fact Check",
    icon: Search,
    colorClass: "text-sky-600 bg-sky-50 border-sky-200 dark:text-sky-400 dark:bg-sky-400/10 dark:border-sky-400/20",
  },
  strategic_decision: {
    label: "Strategic",
    icon: Target,
    colorClass: "text-violet-600 bg-violet-50 border-violet-200 dark:text-violet-400 dark:bg-violet-400/10 dark:border-violet-400/20",
  },
  creative_ideation: {
    label: "Creative",
    icon: Lightbulb,
    colorClass: "text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-400/10 dark:border-amber-400/20",
  },
  trade_off_analysis: {
    label: "Trade-off",
    icon: Scale,
    colorClass: "text-orange-600 bg-orange-50 border-orange-200 dark:text-orange-400 dark:bg-orange-400/10 dark:border-orange-400/20",
  },
  planning_execution: {
    label: "Planning",
    icon: CheckSquare,
    colorClass: "text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-400/10 dark:border-emerald-400/20",
  },
};

export function ModeBadge({ mode, className }: ModeBadgeProps) {
  const config = modeConfig[mode] ?? {
    label: mode,
    icon: HelpCircle,
    colorClass: "text-muted-foreground bg-muted border-border",
  };
  const Icon = config.icon;

  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border font-mono tracking-wide",
      config.colorClass,
      className
    )}>
      <Icon className="h-3 w-3 shrink-0" />
      {config.label}
    </span>
  );
}
