import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { QueryInput } from "@/components/council/QueryInput";
import { ModeBadge } from "@/components/council/ModeBadge";
import { useCredits } from "@/hooks/use-credits";
import { useAuth } from "@/hooks/use-auth";
import {
  useGetCouncilStats,
  useCreateCouncilSession,
  useListCouncilSessions,
  getListCouncilSessionsQueryKey,
  getGetCouncilStatsQueryKey,
} from "@workspace/api-client-react";
import { formatDistanceToNow } from "date-fns";
import { motion, type Variants } from "framer-motion";
import {
  Hexagon, ArrowRight, CheckCircle2, GitMerge,
  Zap, BarChart3, Clock, TrendingUp
} from "lucide-react";
import { cn } from "@/lib/utils";

const FEATURE_ITEMS = [
  { icon: GitMerge, label: "Agreement Map", description: "See where models converge" },
  { icon: Zap, label: "Resolution Engine", description: "Structured paths through disagreement" },
  { icon: BarChart3, label: "Decision Matrix", description: "Scored options across criteria" },
  { icon: CheckCircle2, label: "Action Plan", description: "Concrete next steps, always" },
];

function StatBadge({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="text-center">
      <div className={cn("text-2xl font-bold font-mono", color)}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

const staggerContainer: Variants = {
  animate: { transition: { staggerChildren: 0.07 } },
};
const staggerItem: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function Home() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const uid = user?.id;

  const { data: stats } = useGetCouncilStats({
    query: {
      queryKey: [...getGetCouncilStatsQueryKey(), uid],
      enabled: !!uid,
    },
  });
  const { data: sessions, isLoading: sessionsLoading } = useListCouncilSessions({
    query: {
      queryKey: [...getListCouncilSessionsQueryKey(), uid],
      enabled: !!uid,
    },
  });
  const createSession = useCreateCouncilSession();

  const { credits, deductCredits, showGateModal } = useCredits();

  const handleQuerySubmit = (query: string) => {
    // Check cached credits synchronously — never block on async Supabase calls
    if (credits !== null && credits < 5) { showGateModal(); return; }
    // Fire deduction in background (don't await — Supabase update must not block UX)
    deductCredits(5, "query_full").catch(() => {});
    createSession.mutate(
      { data: { query } },
      { onSuccess: (s) => setLocation(`/session/${s.id}`) }
    );
  };

  // Show only last 2 recent sessions on dashboard
  const recentSessions = sessions?.slice(0, 2) ?? [];

  return (
    <Shell>
      <div className="space-y-16 pb-16">

        {/* Hero */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex flex-col items-center text-center pt-10 pb-4 space-y-8"
        >
          <motion.div variants={staggerItem}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-xs font-medium text-primary mb-6">
              <Hexagon className="h-3.5 w-3.5" />
              Multi-Model Intelligence Council
            </div>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground leading-[1.1] text-balance">
              Intelligence{" "}
              <span className="gradient-text">Synthesized.</span>
            </h1>
            <p className="mt-5 text-base md:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Stop going in circles. Get 3 AI perspectives to stress-test your decision — where they agree, where they clash, and what to do next.
            </p>
          </motion.div>

          {/* Stats row */}
          {(stats?.totalSessions ?? 0) > 0 && (
            <motion.div variants={staggerItem} className="flex items-center gap-8 py-3 px-6 rounded-xl border border-border/60 bg-card">
              <StatBadge value={stats?.totalSessions ?? 0} label="Total sessions" color="text-foreground" />
              <div className="w-px h-8 bg-border" />
              <StatBadge value={stats?.completedSessions ?? 0} label="Completed" color="text-success" />
              <div className="w-px h-8 bg-border" />
              <StatBadge
                value={Object.keys(stats?.sessionsByMode ?? {}).length}
                label="Query modes"
                color="text-primary"
              />
            </motion.div>
          )}

          {/* Credit indicator */}
          {credits !== null && (
            <motion.div variants={staggerItem}>
              <button
                onClick={() => setLocation("/pricing")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-opacity hover:opacity-80",
                  credits === 0
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : credits <= 3
                    ? "border-warning/30 bg-warning/10 text-warning"
                    : "border-primary/20 bg-primary/5 text-primary"
                )}
              >
                <Zap className="h-3 w-3" />
                {credits} credit{credits !== 1 ? "s" : ""} remaining
              </button>
            </motion.div>
          )}

          {/* Query input */}
          <motion.div variants={staggerItem} className="w-full max-w-2xl">
            <QueryInput
              onSubmit={handleQuerySubmit}
              isLoading={createSession.isPending}
              autoFocus
            />
          </motion.div>
        </motion.div>

        {/* Feature chips */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-wrap justify-center gap-3"
        >
          {FEATURE_ITEMS.map(({ icon: Icon, label, description }) => (
            <div
              key={label}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-border/60 bg-card text-sm"
            >
              <div className="flex items-center justify-center w-7 h-7 rounded-md bg-primary/10">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </div>
              <div>
                <div className="font-medium text-foreground text-xs">{label}</div>
                <div className="text-muted-foreground text-[11px]">{description}</div>
              </div>
            </div>
          ))}
        </motion.div>

        {/* Recent Sessions — last 2 only */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Recent Sessions</h2>
            </div>
            {(sessions?.length ?? 0) > 0 && (
              <button
                onClick={() => setLocation("/history")}
                className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors font-medium"
              >
                View all <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {sessionsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-20 rounded-xl border border-border bg-card animate-pulse" />
              ))}
            </div>
          ) : recentSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl border border-border border-dashed bg-muted/20">
              <TrendingUp className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-foreground">No sessions yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Submit a question above to run your first multi-model analysis.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentSessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => setLocation(`/session/${session.id}`)}
                  className="group text-left p-4 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 transition-all duration-150 space-y-3"
                >
                  <div className="text-sm font-medium text-foreground line-clamp-2 group-hover:text-primary transition-colors leading-snug">
                    {session.query}
                  </div>
                  <div className="flex items-center justify-between">
                    <ModeBadge mode={session.mode} />
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {formatDistanceToNow(new Date(session.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </motion.div>

      </div>
    </Shell>
  );
}
