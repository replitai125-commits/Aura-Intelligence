import { useState } from "react";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge, modeConfig } from "@/components/council/ModeBadge";
import {
  useListCouncilSessions,
  useDeleteCouncilSession,
  getListCouncilSessionsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { format, formatDistanceToNow } from "date-fns";
import {
  Brain, Trash2, ArrowRight, Search,
  Filter, Loader2, CheckCircle2,
  Clock, Sparkles, Target, Shield
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const STATUS_CONFIG = {
  complete: { label: "Complete", color: "text-success", dot: "bg-success" },
  processing: { label: "Processing", color: "text-primary", dot: "bg-primary animate-pulse" },
  error: { label: "Error", color: "text-destructive", dot: "bg-destructive" },
  pending: { label: "Pending", color: "text-muted-foreground", dot: "bg-muted-foreground" },
};

const ALL_MODES = ["all", ...Object.keys(modeConfig)];

export default function History() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;

  const { data: sessions, isLoading } = useListCouncilSessions({
    query: {
      queryKey: [...getListCouncilSessionsQueryKey(), uid],
      enabled: !!uid,
    },
  });
  const deleteSession = useDeleteCouncilSession();
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    deleteSession.mutate(
      { id },
      {
        onSuccess: () => {
          toast.success("Session deleted");
          queryClient.invalidateQueries({ queryKey: [...getListCouncilSessionsQueryKey(), uid] });
        },
        onError: () => toast.error("Failed to delete session"),
      }
    );
  };

  const filtered = (sessions ?? []).filter((s) => {
    const matchesSearch = !search || s.query.toLowerCase().includes(search.toLowerCase());
    const matchesMode = modeFilter === "all" || s.mode === modeFilter;
    return matchesSearch && matchesMode;
  });

  const completed = (sessions ?? []).filter((s) => s.status === "complete").length;
  const inProgress = (sessions ?? []).filter((s) => s.status === "processing" || s.status === "pending").length;

  return (
    <Shell>
      <div className="max-w-5xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <Brain className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight">Decision Memory</h1>
            </div>
            <p className="text-muted-foreground text-sm">
              Every council you've run — searchable, revisitable, and decision-ready.
            </p>
          </div>
          {(sessions?.length ?? 0) > 0 && (
            <div className="flex items-center gap-4 text-sm shrink-0">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                <span className="text-muted-foreground">{completed} completed</span>
              </div>
              {inProgress > 0 && (
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span className="text-muted-foreground">{inProgress} active</span>
                </div>
              )}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin mb-3 text-primary" />
            <p className="text-sm">Loading sessions…</p>
          </div>
        ) : !sessions || sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/10 p-12 text-center space-y-6">
            <div className="flex justify-center">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Brain className="h-8 w-8 text-primary" />
              </div>
            </div>
            <div>
              <p className="text-base font-semibold text-foreground mb-1">Your decision memory starts here</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                Every council you run is stored here — with full recommendations, confidence scores, and action plans.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
              {[
                { icon: Target, label: "Decision recommendations" },
                { icon: Shield, label: "Confidence scores" },
                { icon: Sparkles, label: "Scenario analysis" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 text-primary/60" />
                  {label}
                </div>
              ))}
            </div>
            <Button size="sm" onClick={() => setLocation("/")}>
              Run your first council
            </Button>
          </div>
        ) : (
          <>
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search sessions…"
                  className="w-full h-9 pl-9 pr-4 rounded-lg border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
                />
              </div>

              {/* Mode filter */}
              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div className="flex gap-1 flex-wrap">
                  {ALL_MODES.map((m) => (
                    <button
                      key={m}
                      onClick={() => setModeFilter(m)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                        modeFilter === m
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                      )}
                    >
                      {m === "all" ? "All" : (modeConfig[m]?.label ?? m)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Empty state for filter */}
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-dashed border-border">
                <Search className="h-8 w-8 text-muted-foreground/30 mb-3" />
                <p className="text-sm font-medium text-foreground">No sessions match your filters</p>
                <button
                  onClick={() => { setSearch(""); setModeFilter("all"); }}
                  className="text-xs text-primary hover:underline mt-2"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((session) => {
                  const status = STATUS_CONFIG[session.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending;
                  return (
                    <div
                      key={session.id}
                      onClick={() => setLocation(`/session/${session.id}`)}
                      className="group flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 cursor-pointer transition-all duration-150"
                    >
                      {/* Status dot */}
                      <div className={cn("h-2 w-2 rounded-full shrink-0", status.dot)} />

                      {/* Query + meta */}
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate pr-2">
                          {session.query}
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <ModeBadge mode={session.mode} />
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {format(new Date(session.createdAt), "MMM d, yyyy")}
                          </span>
                          <span className="text-[11px] text-muted-foreground hidden sm:block">
                            · {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          className="flex items-center justify-center w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          onClick={(e) => handleDelete(e, session.id)}
                          disabled={deleteSession.isPending}
                          title="Delete session"
                        >
                          {deleteSession.isPending
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : <Trash2 className="h-3.5 w-3.5" />
                          }
                        </button>
                        <div className="flex items-center justify-center w-8 h-8 rounded-lg text-primary bg-primary/10">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
