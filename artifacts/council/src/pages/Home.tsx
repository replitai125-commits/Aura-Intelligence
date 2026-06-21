import { useState, useEffect } from "react";
import { AuthGateModal } from "@/components/council/AuthGateModal";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { QueryInput } from "@/components/council/QueryInput";
import { ModeBadge } from "@/components/council/ModeBadge";
import { useCredits } from "@/hooks/use-credits";
import { useAuth } from "@/hooks/use-auth";
import { track } from "@/lib/analytics";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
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
  ArrowRight, CheckCircle2, Zap, BarChart3, Clock,
  Lightbulb, RouteIcon, Shield, DollarSign, Users, Globe,
  Layers, Truck, Hammer, Rocket, CreditCard, TrendingUp,
  XCircle, Sparkles, Target, Brain, ChevronRight,
  AlertTriangle, Star
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Template definitions ── */
const TEMPLATES = [
  { icon: Rocket, title: "Startup Idea", description: "Evaluate viability & risks", query: "Evaluate this startup idea: [describe your idea, target market, and what problem it solves]. Should I pursue it, and what are the critical risks?" },
  { icon: DollarSign, title: "Pricing Decision", description: "Find the right price point", query: "Help me decide the right pricing strategy for [describe your product/service and target customer]. What price point maximizes growth?" },
  { icon: Users, title: "Hiring Decision", description: "Make the right hire", query: "I need to decide whether to hire [role] now or wait. Context: [describe your company stage, revenue, and what this person would do]. What should I do?" },
  { icon: Globe, title: "Market Entry", description: "Enter a new market", query: "Should I expand into [market/geography/segment]? Here's my current situation: [describe your product, current market, and resources]. What's the best approach?" },
  { icon: Layers, title: "Product Strategy", description: "Prioritize direction", query: "Help me decide the right product strategy: should I [option A] or [option B]? Context: [describe your product, users, and the tradeoffs you're weighing]." },
  { icon: BarChart3, title: "Feature Priority", description: "Decide what to build", query: "I have these features to prioritize: [list your features]. Given [describe your users, stage, and constraints], which should I build first and why?" },
  { icon: Truck, title: "Vendor Selection", description: "Choose the right vendor", query: "Help me choose between these vendors/tools: [list your options]. My requirements are [describe criteria, budget, and constraints]. Which should I pick?" },
  { icon: Hammer, title: "Build vs Buy", description: "Make or purchase?", query: "Should I build or buy [describe the capability/tool]? Context: my team has [skills], budget is [range], and we need it within [timeline]." },
  { icon: TrendingUp, title: "Growth Strategy", description: "Pick your growth lever", query: "What's the best growth strategy for [describe your business, current metrics, and target]? I'm considering [list approaches]. Which should I focus on?" },
  { icon: CreditCard, title: "Funding Decision", description: "Raise or bootstrap?", query: "Should I raise funding or stay bootstrapped? Context: [describe your business, revenue, growth rate, and what you'd use funding for]. What's the right call?" },
];

/* ── Comparison data ── */
const ONE_AI = [
  "Single perspective only",
  "No consensus detection",
  "No conflict analysis",
  "No confidence score",
  "Vague or no action plan",
  "No structured reasoning",
];
const COUNCIL_WINS = [
  "3 expert models in parallel",
  "Consensus findings surfaced",
  "Key disagreements + WHY",
  "Confidence score 0–100",
  "Concrete action plan always",
  "Decision-ready report",
];

/* ── Recent wins (illustrative) ── */
const RECENT_WINS = [
  { icon: Rocket, category: "Startup Validation", insight: "Decided to build B2B SaaS in HR after Council surfaced an underserved niche competitors missed.", confidence: 88 },
  { icon: Globe, category: "Market Entry", insight: "Prioritized EU over US after Council identified a 6-month first-mover window competitors hadn't seen.", confidence: 79 },
  { icon: Users, category: "Hiring Decision", insight: "Chose fractional CTO over full-time hire — saved $120k runway while maintaining technical momentum.", confidence: 85 },
  { icon: DollarSign, category: "Pricing Strategy", insight: "Moved from $29 to $97/month after Council identified chronic underpricing vs market benchmarks.", confidence: 91 },
];

/* ── Motion variants ── */
const staggerContainer: Variants = { animate: { transition: { staggerChildren: 0.07 } } };
const staggerItem: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function Home() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const uid = user?.id;

  const [prefillQuery, setPrefillQuery] = useState<string | undefined>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("q") ?? undefined;
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    if (q) {
      setPrefillQuery(q);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const { data: stats } = useGetCouncilStats({
    query: { queryKey: [...getGetCouncilStatsQueryKey(), uid], enabled: !!uid },
  });
  const { data: sessions, isLoading: sessionsLoading } = useListCouncilSessions({
    query: { queryKey: [...getListCouncilSessionsQueryKey(), uid], enabled: !!uid },
  });
  const createSession = useCreateCouncilSession();
  const { credits, showGateModal } = useCredits();
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [authGateOpen, setAuthGateOpen] = useState(false);
  const [extractingDocument, setExtractingDocument] = useState(false);

  const COMBINED_MAX_CHARS = 20_000;

  async function extractAndSubmit(q: string, filesToExtract: File[]) {
    let documentName: string | undefined;
    let documentContext: string | undefined;

    if (filesToExtract.length > 0) {
      setExtractingDocument(true);
      try {
        const { data: { session: authSession } } = await supabase.auth.getSession();
        const token = authSession?.access_token;

        const results: { filename: string; text: string }[] = [];
        for (const file of filesToExtract) {
          const formData = new FormData();
          formData.append("file", file);
          const res = await fetch("/api/council/extract-document", {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData,
          });
          if (!res.ok) {
            const err: { error?: string } = await res.json().catch(() => ({}));
            toast.error(err.error ?? `Couldn't read "${file.name}" — try a different format.`);
            setExtractingDocument(false);
            return;
          }
          const data = await res.json() as { extractedText: string; filename: string; truncated: boolean };
          results.push({ filename: data.filename, text: data.extractedText });
        }

        documentName = results.map(r => r.filename).join(", ");
        const combined = results.length === 1
          ? results[0].text
          : results.map(r => `[${r.filename}]\n${r.text}`).join("\n\n---\n\n");

        const wasTruncated = combined.length > COMBINED_MAX_CHARS;
        documentContext = wasTruncated ? combined.slice(0, COMBINED_MAX_CHARS) : combined;
        if (wasTruncated) toast.info("Combined document content was truncated to 20,000 characters.");
      } catch {
        toast.error("Couldn't read one of the files — check they aren't corrupted.");
        setExtractingDocument(false);
        return;
      }
      setExtractingDocument(false);
    }

    track.councilStarted({ queryLength: q.length });
    createSession.mutate(
      { data: { query: q, ...(documentName ? { documentName } : {}), ...(documentContext ? { documentContext } : {}) } },
      { onSuccess: (s) => setLocation(`/session/${s.id}`) }
    );
  }

  // Auto-submit stored query after the user signs in
  useEffect(() => {
    if (!user?.id || !pendingQuery) return;
    const q = pendingQuery;
    const fs = pendingFiles;
    setPendingQuery(null);
    setPendingFiles([]);
    setAuthGateOpen(false);
    void extractAndSubmit(q, fs);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleQuerySubmit = (query: string, files: File[]) => {
    if (!user) {
      setPendingQuery(query);
      setPendingFiles(files);
      setAuthGateOpen(true);
      return;
    }
    if (credits !== null && credits <= 0) { showGateModal(); return; }
    void extractAndSubmit(query, files);
  };

  const handleTemplateClick = (query: string, templateName?: string) => {
    track.templateUsed({ templateName });
    setPrefillQuery(query);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const recentSessions = sessions?.slice(0, 3) ?? [];
  const hasHistory = (sessions?.length ?? 0) > 0;
  const showPricingCta = credits !== null && credits === 0;

  return (
    <>
    <Shell>
      <div className="max-w-4xl mx-auto space-y-14 pb-20">

        {/* ── 1. Hero ── */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="flex flex-col items-center text-center pt-8 space-y-6"
        >
          <motion.div variants={staggerItem}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-primary/5 text-xs font-medium text-primary mb-5">
              <Sparkles className="h-3.5 w-3.5" />
              Decision Intelligence Platform
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-foreground leading-[1.1] text-balance">
              Stop Comparing AI Responses.<br />
              <span className="gradient-text">Get One Decision.</span>
            </h1>
            <p className="mt-4 text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Run 3 expert AI models through a structured council process. Surface consensus, disagreements, risks, confidence, and next actions in one decision-ready report.
            </p>
          </motion.div>

          {/* Social proof stats */}
          <motion.div variants={staggerItem} className="flex flex-wrap justify-center gap-3">
            {[
              { icon: Brain, label: "3 Expert Models" },
              { icon: CheckCircle2, label: "Consensus Analysis" },
              { icon: Shield, label: "Decision Confidence" },
              { icon: Target, label: "Action Plan" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/60 bg-card text-xs text-foreground/80 font-medium">
                <Icon className="h-3.5 w-3.5 text-primary" />
                {label}
              </div>
            ))}
          </motion.div>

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

          {/* ── 3. Query Input ── */}
          <motion.div variants={staggerItem} className="w-full max-w-2xl space-y-2">
            <div className="text-xs text-muted-foreground text-left font-medium px-1">
              What are you deciding today?
            </div>
            <QueryInput
              onSubmit={handleQuerySubmit}
              isLoading={createSession.isPending || extractingDocument}
              autoFocus
              initialValue={prefillQuery}
            />
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] text-muted-foreground">1 credit per analysis · {credits ?? "—"} remaining</span>
              <span className="text-[11px] text-muted-foreground">PDF, DOCX & image upload supported</span>
            </div>
          </motion.div>
        </motion.div>

        {/* ── 2. Trust Strip ── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="flex flex-wrap justify-center gap-x-6 gap-y-2 py-3 border-y border-border/40"
        >
          {[
            "Multi-model analysis",
            "Structured reasoning",
            "Decision confidence",
            "Exportable reports",
            "Founder-friendly",
            "Enterprise-ready",
          ].map((label) => (
            <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              {label}
            </div>
          ))}
        </motion.div>

        {/* ── 4. Why Council? Comparison ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-foreground">Why Council?</h2>
            <p className="text-sm text-muted-foreground mt-1">One AI gives you an answer. Council gives you a decision.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* One AI Model */}
            <div className="rounded-xl border border-border bg-card/50 overflow-hidden">
              <div className="px-5 py-3.5 bg-muted/40 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-muted-foreground/40" />
                  <span className="text-sm font-semibold text-muted-foreground">One AI Model</span>
                </div>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                {ONE_AI.map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                    <XCircle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
            {/* Council */}
            <div className="rounded-xl border border-primary/30 bg-primary/5 overflow-hidden">
              <div className="px-5 py-3.5 bg-primary/10 border-b border-primary/20">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                  <span className="text-sm font-semibold text-primary">Council — 3 Models</span>
                  <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-primary text-primary-foreground font-bold">PRO</span>
                </div>
              </div>
              <div className="px-5 py-4 space-y-2.5">
                {COUNCIL_WINS.map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-sm text-foreground/85">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── 5. Sample Report Preview ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.55 }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">What a Council Report Looks Like</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Live preview from a real analysis</p>
            </div>
            <span className="text-[11px] px-2 py-1 rounded-md bg-muted border border-border text-muted-foreground font-mono">Example</span>
          </div>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-primary via-accent to-emerald-500 rounded-t-xl" style={{ position: "relative" }} />
            <div className="p-5 space-y-4">
              {/* Confidence */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-emerald-500" />
                  <span className="text-xs font-semibold text-foreground">Decision Confidence</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: "84%" }} />
                  </div>
                  <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">84/100</span>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">High</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Consensus */}
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/8 border border-emerald-200 dark:border-emerald-500/20">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Consensus</span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-snug">"Launch MVP before seeking funding. Validate with real users first."</p>
                </div>
                {/* Disagreement */}
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-500/8 border border-amber-200 dark:border-amber-500/20">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Disagreement</span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-snug">"Pricing strategy — freemium vs paid from day one."</p>
                </div>
                {/* Action */}
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Target className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-semibold text-primary">Action</span>
                  </div>
                  <p className="text-xs text-foreground/80 leading-snug">"Interview 20 potential customers before writing a line of code."</p>
                </div>
              </div>

              <button
                onClick={() => handleTemplateClick("Should I launch my startup idea before seeking funding, or should I validate the market first? I have a SaaS product for HR teams with 3 paying beta users.", "Startup Idea Demo")}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-primary/20 bg-primary/5 text-primary text-xs font-medium hover:bg-primary/10 transition-colors"
              >
                Run a real council like this
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* ── 6. Templates ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">Decision Templates</h2>
            <span className="text-xs text-muted-foreground">— click to start</span>
          </div>
          {/* Mobile: horizontal scroll, Desktop: grid */}
          <div className="flex gap-2.5 overflow-x-auto pb-2 md:grid md:grid-cols-5 md:overflow-visible scrollbar-hide snap-x snap-mandatory">
            {TEMPLATES.map(({ icon: Icon, title, description, query }) => (
              <button
                key={title}
                onClick={() => handleTemplateClick(query, title)}
                className="group snap-start text-left p-3.5 rounded-xl border border-border bg-card hover:border-primary/30 hover:bg-primary/5 transition-all duration-150 space-y-2 shrink-0 w-40 md:w-auto"
              >
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
                  <Icon className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors leading-snug">{title}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{description}</div>
                </div>
              </button>
            ))}
          </div>
        </motion.div>

        {/* ── 6. Pricing CTA (only if credits = 0) ── */}
        {showPricingCta && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="rounded-xl border border-primary/30 bg-gradient-to-br from-primary/10 to-accent/5 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-1">Out of Credits</div>
                <h3 className="text-xl font-bold text-foreground">Unlock More Councils</h3>
                <p className="text-sm text-muted-foreground mt-1">Keep making better decisions with unlimited analyses.</p>
              </div>
              <Zap className="h-8 w-8 text-primary shrink-0" />
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                "Unlimited council analyses",
                "PDF export reports",
                "Full decision history",
                "Decision memory",
                "Premium templates",
                "Priority processing",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2 text-sm text-foreground/80">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  {f}
                </li>
              ))}
            </ul>
            <button
              onClick={() => setLocation("/pricing")}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm"
            >
              <CreditCard className="h-4 w-4" />
              Upgrade Now
              <ArrowRight className="h-4 w-4 ml-auto" />
            </button>
          </motion.div>
        )}

        {/* ── 7. Recent Wins ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.65 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Star className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">Decisions Council Has Helped With</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RECENT_WINS.map(({ icon: Icon, category, insight, confidence }) => (
              <div key={category} className="p-4 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Icon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="text-xs font-semibold text-foreground">{category}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                    <Shield className="h-3 w-3" />
                    {confidence}%
                  </div>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{insight}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── 8. Recent Decisions OR Empty State ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.7 }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-base font-semibold text-foreground">Your Recent Decisions</h2>
            </div>
            {hasHistory && (
              <button
                onClick={() => setLocation("/history")}
                className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors font-medium"
              >
                View all <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          {sessionsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl border border-border bg-card animate-pulse" />
              ))}
            </div>
          ) : recentSessions.length === 0 ? (
            /* ── 9. Empty State Marketing ── */
            <div className="rounded-xl border border-border border-dashed bg-muted/20 p-8">
              <div className="text-center mb-6">
                <h3 className="text-sm font-semibold text-foreground mb-1">What happens after you run a council?</h3>
                <p className="text-xs text-muted-foreground">Here's your decision in 5 steps</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {[
                  { step: 1, icon: Brain, label: "Three experts analyze", desc: "Analyst, Strategist & Synthesizer independently evaluate your question" },
                  { step: 2, icon: CheckCircle2, label: "Consensus identified", desc: "Points of agreement across all models are surfaced and weighted" },
                  { step: 3, icon: AlertTriangle, label: "Conflicts surfaced", desc: "Disagreements are identified with root-cause explanation" },
                  { step: 4, icon: Shield, label: "Confidence calculated", desc: "A 0-100 confidence score based on evidence quality and consensus strength" },
                  { step: 5, icon: RouteIcon, label: "Action plan generated", desc: "Concrete next steps tailored to your specific situation" },
                ].map(({ step, icon: Icon, label, desc }) => (
                  <div key={step} className="flex flex-col items-center text-center space-y-2">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center relative">
                      <Icon className="h-4 w-4 text-primary" />
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">{step}</span>
                    </div>
                    <div className="text-xs font-semibold text-foreground">{label}</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">{desc}</div>
                  </div>
                ))}
              </div>
              <div className="text-center mt-6">
                <button
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="inline-flex items-center gap-2 text-xs text-primary font-medium hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Run your first council above
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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

        {/* ── 11. Stats Footer ── */}
        {(stats?.totalSessions ?? 0) > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="py-4 border-t border-border/40"
          >
            <div className="flex flex-wrap justify-center gap-8">
              <div className="text-center">
                <div className="text-2xl font-bold font-mono text-foreground">{stats?.totalSessions ?? 0}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Councils Run</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{stats?.completedSessions ?? 0}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Decisions Completed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold font-mono text-primary">{Object.keys(stats?.sessionsByMode ?? {}).length}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Query Modes Used</div>
              </div>
            </div>
          </motion.div>
        )}

      </div>
    </Shell>
    <AuthGateModal
      open={authGateOpen}
      onClose={() => setAuthGateOpen(false)}
      pendingQuery={pendingQuery}
    />
    </>
  );
}
