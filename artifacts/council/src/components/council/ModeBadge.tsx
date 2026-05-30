import { Search, Target, Lightbulb, Scale, CheckSquare, HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type ModeBadgeProps = {
  mode: string;
  className?: string;
};

export const modeConfig: Record<string, { label: string; icon: any; colorClass: string }> = {
  factual_verification: { label: "Fact Check", icon: Search, colorClass: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
  strategic_decision: { label: "Strategic", icon: Target, colorClass: "text-purple-400 bg-purple-400/10 border-purple-400/20" },
  creative_ideation: { label: "Creative", icon: Lightbulb, colorClass: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" },
  trade_off_analysis: { label: "Trade-off", icon: Scale, colorClass: "text-orange-400 bg-orange-400/10 border-orange-400/20" },
  planning_execution: { label: "Planning", icon: CheckSquare, colorClass: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20" },
};

export function ModeBadge({ mode, className = "" }: ModeBadgeProps) {
  const config = modeConfig[mode] || { label: mode, icon: HelpCircle, colorClass: "text-gray-400 bg-gray-400/10 border-gray-400/20" };
  const Icon = config.icon;

  return (
    <Badge variant="outline" className={`font-mono font-normal flex items-center gap-1.5 px-2 py-0.5 ${config.colorClass} ${className}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}
