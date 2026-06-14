import { useState } from "react";
import { CheckCircle2, XCircle, AlertCircle, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUpdateSessionOutcome } from "@workspace/api-client-react";
import { toast } from "sonner";

type OutcomeStatus = "pending" | "successful" | "partially_successful" | "unsuccessful";

const OUTCOME_OPTIONS: {
  value: OutcomeStatus;
  label: string;
  icon: React.ElementType;
  activeClass: string;
  inactiveClass: string;
}[] = [
  {
    value: "pending",
    label: "Pending",
    icon: Clock,
    activeClass: "bg-muted-foreground/20 border-muted-foreground/40 text-foreground",
    inactiveClass: "border-border/50 text-muted-foreground hover:border-muted-foreground/30",
  },
  {
    value: "successful",
    label: "Successful",
    icon: CheckCircle2,
    activeClass: "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50 text-emerald-700 dark:text-emerald-400",
    inactiveClass: "border-border/50 text-muted-foreground hover:border-emerald-300 hover:text-emerald-600 dark:hover:text-emerald-400",
  },
  {
    value: "partially_successful",
    label: "Partial",
    icon: AlertCircle,
    activeClass: "bg-amber-50 dark:bg-amber-500/15 border-amber-400 dark:border-amber-500/50 text-amber-700 dark:text-amber-400",
    inactiveClass: "border-border/50 text-muted-foreground hover:border-amber-300 hover:text-amber-600 dark:hover:text-amber-400",
  },
  {
    value: "unsuccessful",
    label: "Unsuccessful",
    icon: XCircle,
    activeClass: "bg-destructive/10 border-destructive/50 text-destructive",
    inactiveClass: "border-border/50 text-muted-foreground hover:border-destructive/30 hover:text-destructive",
  },
];

interface OutcomePickerProps {
  sessionId: number;
  currentOutcome: OutcomeStatus;
  compact?: boolean;
}

export function OutcomePicker({ sessionId, currentOutcome, compact = false }: OutcomePickerProps) {
  const [selected, setSelected] = useState<OutcomeStatus>(currentOutcome);
  const updateOutcome = useUpdateSessionOutcome();

  const handleSelect = (value: OutcomeStatus) => {
    if (value === selected) return;
    setSelected(value);
    updateOutcome.mutate(
      { id: sessionId, data: { outcomeStatus: value } },
      {
        onError: () => {
          setSelected(selected);
          toast.error("Failed to update outcome");
        },
      }
    );
  };

  return (
    <div className={cn("flex items-center gap-1.5", compact ? "gap-1" : "gap-1.5")}>
      {!compact && (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 mr-1 shrink-0">
          Outcome:
        </span>
      )}
      {OUTCOME_OPTIONS.map(({ value, label, icon: Icon, activeClass, inactiveClass }) => (
        <button
          key={value}
          onClick={(e) => { e.stopPropagation(); handleSelect(value); }}
          disabled={updateOutcome.isPending}
          title={label}
          className={cn(
            "flex items-center gap-1 rounded-md border text-xs font-medium transition-all duration-150",
            compact ? "px-2 py-1" : "px-2.5 py-1.5",
            selected === value ? activeClass : inactiveClass,
            "disabled:opacity-60"
          )}
        >
          {updateOutcome.isPending && selected === value ? (
            <Loader2 className={cn("animate-spin shrink-0", compact ? "h-3 w-3" : "h-3.5 w-3.5")} />
          ) : (
            <Icon className={cn("shrink-0", compact ? "h-3 w-3" : "h-3.5 w-3.5")} />
          )}
          {!compact && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
}
