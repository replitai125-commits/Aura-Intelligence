import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { ModeBadge, modeConfig } from "@/components/council/ModeBadge";
import { OutcomePicker } from "@/components/council/OutcomePicker";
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
  Clock, Sparkles, Target, Shield,
  ChevronUp, ChevronDown, SortAsc,
  Rocket, DollarSign, Users, Globe, Layers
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

const OUTCOME_CONFIG = {
  pending: { label: "Pending", dot: "bg-muted-foreground/40" },
  successful: { label: "Successful", dot: "bg-emerald-500" },
  partially_successful: { label: "Partial", dot: "bg-amber-500" },
  unsuccessful: { label: "Unsuccessful", dot: "bg-destructive/70" },
};

const ALL_MODES = ["all", ...Object.keys(modeConfig)];
const ALL_OUTCOMES = ["all", "pending", "successful", "partially_successful", "unsuccessful"];

type SortField = "date" | "none";
type SortDir = "asc" | "desc";

const EXAMPLE_PROMPTS = [
  {
    icon: Rocket,
    title: "Startup validation",
    query: "Should I pursue this startup idea? I have a SaaS product for [target market] that solves [problem]. What are the critical risks and viability factors I should evaluate?",
  },
  {
    icon: DollarSign,
    title: "Pricing strategy",
    query: "What pricing strategy should I use for my [product/service]? My target customer is [describe], current alternatives cost [range], and I need to decide between [pricing models].",
  },
  {
    icon: Users,
    title: "Hiring decision",
    query: "Should I hire a [role] now or wait? Our company is at [stage], revenue is [range], and this person would [describe responsibilities]. What factors should drive this decision?",
  },
  {
    icon: Globe,
    title: "Market entry",
    query: "Should I expand into [market/geography]? I currently serve [existing market] and have [resources/constraints]. What's the right approach and timing?",
  },
  {
    icon: Layers,
    title: "Product strategy",
    query: "Help me decide the right product strategy: should I [option A] or [option B]? We have [user base], our key constraint is [describe], and the main tradeoff is [describe].",
  },
];

type SortKey = "newest" | "oldest";

const EXAMPLE_DECISIONS = [
  "Should I hire a full-time engineer or use contractors for the next 6 months?",
  "Should I raise a Series A now or stay bootstrapped until $1M ARR?",
  "Build vs buy: should we build our own auth system or use Clerk?",
  "Which market should we enter first — EU or APAC?",
];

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
  const [outcomeFilter, setOutcomeFilter] = useState("all");
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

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

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const filtered = useMemo(() => {
    let list = (sessions ?? []).filter((s) => {
      const matchesSearch = !search || s.query.toLowerCase().includes(search.toLowerCase());
      const matchesMode = modeFilter === "all" || s.mode === modeFilter;
      const matchesOutcome = outcomeFilter === "all" || s.outcomeStatus === outcomeFilter;
      return matchesSearch && matchesMode && matchesOutcome;
    });

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === "date") {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [sessions, search, modeFilter, outcomeFilter, sortField, sortDir]);

  const completed = (sessions ?? []).filter((s) => s.status === "complete").length;
  const inProgress = (sessions ?? []).filter((s) => s.status === "processing" || s.status === "pending").length;
  const tracked = (sessions ?? []).filter((s) => s.outcomeStatus).length;

  const hasActiveFilters = search || modeFilter !== "all" || outcomeFilter !== "all";

  function SortButton({ field, label }: { field: SortField; label: string }) {
    const active = sortField === field;
    return (
      <button
        onClick={() => toggleSort(field)}
        className={cn(
          "flex items-center gap-1 text-xs px-2.5 py-1 rounded-md border transition-all",
          active
            ? "bg-primary/10 border-primary/30 text-primary font-medium"
            : "border-border/50 text-muted-foreground hover:text-foreground hover:border-border"
        )}
      >
        {active ? (
          sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
        ) : (
          <SortAsc className="h-3 w-3" />
        )}
        {label}
      </button>
    );
  }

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
              {tracked > 0 && (
                <div className="flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-muted-foreground">{tracked} tracked</span>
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
          <div className="space-y-6">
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

            {/* Example decision prompts */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Example decisions to try
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {EXAMPLE_PROMPTS.map(({ icon: Icon, title, query }) => (
                  <button
                    key={title}
                    onClick={() => {
                      const params = new URLSearchParams({ q: query });
                      setLocation(`/?${params.toString()}`);
                    }}
                    className="group text-left p-3.5 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 transition-all duration-150 space-y-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 group-hover:bg-primary/15 transition-colors">
                        <Icon className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">{title}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">{query}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Filters + Sort */}
            <div className="space-y-3">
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

                {/* Sort controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <SortButton field="date" label="Date" />
                </div>
              </div>

              {/* Sort */}
              <div className="flex items-center gap-1.5 shrink-0">
                <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div className="flex gap-1">
                  {(["newest", "oldest"] as SortKey[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => setSortKey(key)}
                      className={cn(
                        "flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                        sortKey === key
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {key === "newest" ? <SortDesc className="h-3 w-3" /> : <SortAsc className="h-3 w-3" />}
                      {key === "newest" ? "Newest" : "Oldest"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Mode + Outcome filter row */}
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Mode filter */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground shrink-0">Mode:</span>
                </div>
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
                      {m === "all" ? "All modes" : (modeConfig[m]?.label ?? m)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outcome filter */}
              <div className="flex items-center gap-1.5 flex-wrap sm:ml-auto">
                <Target className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <div className="flex gap-1 flex-wrap">
                  {[
                    { key: "all", label: "All outcomes" },
                    { key: "implemented", label: "Implemented" },
                    { key: "partially_implemented", label: "Partial" },
                    { key: "declined", label: "Declined" },
                    { key: "none", label: "Untracked" },
                  ].map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setOutcomeFilter(key)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                        outcomeFilter === key
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outcome filter */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground shrink-0">Outcome:</span>
                </div>
                <div className="flex gap-1 flex-wrap">
                  {ALL_OUTCOMES.map((o) => (
                    <button
                      key={o}
                      onClick={() => setOutcomeFilter(o)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                        outcomeFilter === o
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                      )}
                    >
                      {o === "all" ? "All" : OUTCOME_CONFIG[o as keyof typeof OUTCOME_CONFIG]?.label ?? o}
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
                  onClick={() => { setSearch(""); setModeFilter("all"); setOutcomeFilter("all"); }}
                  className="text-xs text-primary hover:underline mt-2"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((session) => {
                  const status = STATUS_CONFIG[session.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending;
                  const outcome = OUTCOME_CONFIG[session.outcomeStatus as keyof typeof OUTCOME_CONFIG] ?? OUTCOME_CONFIG.pending;
                  return (
                    <div
                      key={session.id}
                      onClick={() => setLocation(`/session/${session.id}`)}
                      className="group flex items-start gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 cursor-pointer transition-all duration-150"
                    >
                      {/* Status dot */}
                      <div className={cn("h-2 w-2 rounded-full shrink-0 mt-2", status.dot)} />

                      {/* Query + meta */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors pr-2 leading-snug">
                          {session.query}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <ModeBadge mode={session.mode} />
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {format(new Date(session.createdAt), "MMM d, yyyy")}
                          </span>
                          <span className="text-[11px] text-muted-foreground hidden sm:block">
                            · {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}
                          </span>
                          {session.outcomeStatus !== "pending" && (
                            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <div className={cn("h-1.5 w-1.5 rounded-full", outcome.dot)} />
                              {outcome.label}
                            </span>
                          )}
                        </div>
                        {session.status === "complete" && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <OutcomePicker
                              sessionId={session.id}
                              currentOutcome={session.outcomeStatus as "pending" | "successful" | "partially_successful" | "unsuccessful"}
                              compact
                            />
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity mt-0.5">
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
