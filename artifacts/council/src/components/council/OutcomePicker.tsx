import { useState } from "react";
import {
  useUpdateCouncilSessionOutcome,
  getListCouncilSessionsQueryKey,
  getGetCouncilSessionQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, MinusCircle, XCircle, Clock, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type OutcomeStatus = "implemented" | "partially_implemented" | "declined" | "pending_review" | null;

interface OutcomeOption {
  value: OutcomeStatus;
  label: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
}

const OUTCOME_OPTIONS: OutcomeOption[] = [
  {
    value: "implemented",
    label: "Implemented",
    icon: CheckCircle2,
    color: "text-emerald-700 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    border: "border-emerald-300 dark:border-emerald-500/30",
  },
  {
    value: "partially_implemented",
    label: "Partially Done",
    icon: MinusCircle,
    color: "text-amber-700 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    border: "border-amber-300 dark:border-amber-500/30",
  },
  {
    value: "declined",
    label: "Declined",
    icon: XCircle,
    color: "text-red-700 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-500/10",
    border: "border-red-300 dark:border-red-500/30",
  },
  {
    value: "pending_review",
    label: "Reviewing",
    icon: Clock,
    color: "text-blue-700 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-500/10",
    border: "border-blue-300 dark:border-blue-500/30",
  },
];

interface OutcomePickerProps {
  sessionId: number;
  currentOutcome: OutcomeStatus;
  userId?: string;
  compact?: boolean;
}

export function OutcomePicker({ sessionId, currentOutcome, compact = false }: OutcomePickerProps) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const updateOutcome = useUpdateCouncilSessionOutcome();

  const current = OUTCOME_OPTIONS.find((o) => o.value === currentOutcome) ?? null;

  const handleSelect = (value: OutcomeStatus) => {
    setOpen(false);
    updateOutcome.mutate(
      { id: sessionId, data: { outcomeStatus: value } },
      {
        onSuccess: () => {
          const label = OUTCOME_OPTIONS.find((o) => o.value === value)?.label ?? "Updated";
          toast.success(`Outcome marked as ${label}`);
          queryClient.invalidateQueries({ queryKey: getListCouncilSessionsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetCouncilSessionQueryKey(sessionId) });
        },
        onError: () => toast.error("Failed to update outcome"),
      }
    );
  };

  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
            current
              ? cn(current.bg, current.border, current.color)
              : "bg-card border-border/60 text-muted-foreground hover:text-foreground"
          )}
        >
          {current ? (
            <>
              <current.icon className="h-3 w-3 shrink-0" />
              {current.label}
            </>
          ) : (
            <>
              <Clock className="h-3 w-3 text-muted-foreground/50 shrink-0" />
              Track outcome
            </>
          )}
          <ChevronDown className={cn("h-3 w-3 shrink-0 transition-transform", open && "rotate-180")} />
        </button>

        {open && (
          <div
            className="absolute z-50 top-full mt-1 left-0 bg-card border border-border rounded-lg shadow-lg py-1 min-w-[160px]"
            onClick={(e) => e.stopPropagation()}
          >
            {OUTCOME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = currentOutcome === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => handleSelect(opt.value)}
                  className={cn(
                    "w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-muted/50 transition-colors",
                    isSelected && "font-semibold"
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", opt.color)} />
                  <span className={isSelected ? opt.color : "text-foreground/80"}>{opt.label}</span>
                  {isSelected && <span className="ml-auto text-[10px] text-muted-foreground">✓</span>}
                </button>
              );
            })}
            {currentOutcome && (
              <button
                onClick={() => handleSelect(null)}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-left text-muted-foreground hover:bg-muted/50 transition-colors border-t border-border/50 mt-1"
              >
                Clear outcome
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        Outcome tracking
      </div>
      <div className="flex flex-wrap gap-2">
        {OUTCOME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = currentOutcome === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              disabled={updateOutcome.isPending}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all",
                isSelected
                  ? cn(opt.bg, opt.border, opt.color, "ring-1 ring-offset-1", opt.border)
                  : "bg-card border-border/60 text-muted-foreground hover:text-foreground hover:border-border"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", isSelected ? opt.color : "text-muted-foreground/60")} />
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function outcomeStatusDisplay(status: OutcomeStatus) {
  return OUTCOME_OPTIONS.find((o) => o.value === status) ?? null;
}
