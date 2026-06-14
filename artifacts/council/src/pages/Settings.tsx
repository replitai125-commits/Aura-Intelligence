import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { useCredits } from "@/hooks/use-credits";
import { supabase } from "@/lib/supabase";
import { useStripePortal, useStripeSubscription } from "@/hooks/use-stripe";
import {
  useGetCouncilStats,
  getGetCouncilStatsQueryKey,
  useDeleteAllCouncilSessions,
} from "@workspace/api-client-react";
import {
  Settings as SettingsIcon, Palette, Info, Sun, Moon, Monitor,
  User, Zap, Bell, Shield, LogOut, Trash2, Download, CreditCard,
  Check, X, Crown, Brain, Target, BarChart3, Gift, Copy, Sparkles,
  Clock, TrendingUp, FileText, ChevronRight, Star, Loader2, ExternalLink
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import type { ReactNode } from "react";

/* ── Shared layout primitives ── */
interface SectionProps { icon: React.ElementType; title: string; description: string; children: ReactNode; }
interface RowProps { label: string; description?: string; children: ReactNode; }
interface ThemeOptionProps { value: Theme; current: Theme; icon: React.ElementType; label: string; onSelect: (t: Theme) => void; }

function Section({ icon: Icon, title, description, children }: SectionProps) {
  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="px-6 py-4 bg-muted/30 border-b border-border">
        <div className="flex items-center gap-2.5">
          <Icon className="h-4 w-4 text-primary" />
          <div>
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          </div>
        </div>
      </div>
      <div className="divide-y divide-border/60">{children}</div>
    </div>
  );
}

function Row({ label, description, children }: RowProps) {
  return (
    <div className="flex items-center justify-between px-6 py-4 bg-card gap-4">
      <div className="min-w-0">
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ThemeOption({ value, current, icon: Icon, label, onSelect }: ThemeOptionProps) {
  return (
    <button
      onClick={() => onSelect(value)}
      className={cn(
        "flex flex-col items-center gap-2 px-4 py-3 rounded-lg border text-xs font-medium transition-all",
        current === value
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-muted/30 text-muted-foreground hover:text-foreground hover:border-border/80"
      )}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
        checked ? "bg-primary" : "bg-muted border border-border"
      )}
    >
      <span className={cn(
        "inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform",
        checked ? "translate-x-4.5" : "translate-x-0.5"
      )} />
    </button>
  );
}

/* ── Plan feature list row ── */
function PlanFeature({ included, children }: { included: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex items-center gap-2 text-xs", included ? "text-foreground" : "text-muted-foreground/60")}>
      {included
        ? <Check className="h-3.5 w-3.5 text-success shrink-0" />
        : <X className="h-3.5 w-3.5 shrink-0" />
      }
      {children}
    </div>
  );
}

/* ── Stat card ── */
function StatCard({ icon: Icon, label, value, color = "text-primary" }: {
  icon: React.ElementType; label: string; value: string | number; color?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 p-4 rounded-lg border border-border bg-card">
      <Icon className={cn("h-4 w-4", color)} />
      <div className="text-xl font-bold text-foreground">{value}</div>
      <div className="text-[11px] text-muted-foreground leading-tight">{label}</div>
    </div>
  );
}

interface Transaction {
  id: string;
  action_type: string;
  credits_changed: number;
  description: string;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  signup_bonus: "Welcome bonus",
  query_full: "Full Council run",
  query_followup: "Follow-up question",
  purchase: "Plan upgrade",
  referral: "Referral bonus",
};

/* ── Zero-credits upgrade state ── */
function ZeroCreditsState({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <div className="px-6 py-8 bg-card text-center space-y-5">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 mx-auto">
        <Crown className="h-6 w-6 text-primary" />
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground mb-1">
          You've completed all free council sessions.
        </p>
        <p className="text-xs text-muted-foreground max-w-xs mx-auto">
          Council has already helped thousands analyze startup decisions, hiring calls, pricing strategy, and more.
        </p>
      </div>
      <div className="text-left max-w-xs mx-auto space-y-2 p-4 rounded-lg bg-muted/40 border border-border">
        <p className="text-xs font-semibold text-foreground mb-3">Upgrade to continue receiving:</p>
        {["Consensus Analysis", "Confidence Scores", "Scenario Analysis", "Action Plans", "Decision Memory"].map((f) => (
          <div key={f} className="flex items-center gap-2 text-xs text-foreground">
            <Check className="h-3.5 w-3.5 text-success shrink-0" />
            {f}
          </div>
        ))}
      </div>
      <Button className="gap-1.5" onClick={onUpgrade}>
        <Crown className="h-3.5 w-3.5" />
        Make Better Decisions Faster
      </Button>
    </div>
  );
}

/* ── Main page ── */
export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { user, signOut } = useAuth();
  const { credits, creditsUsed, plan, creditsUnavailable } = useCredits();
  const [, setLocation] = useLocation();
  const [emailDigest, setEmailDigest] = useState(() =>
    localStorage.getItem("council_notif_email") === "true"
  );
  const [weeklyDigest, setWeeklyDigest] = useState(() =>
    localStorage.getItem("council_notif_weekly") === "true"
  );
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [referralCopied, setReferralCopied] = useState(false);

  const deleteAllSessions = useDeleteAllCouncilSessions();
  const { subscription, plan: stripePlan, refresh: refreshSubscription } = useStripeSubscription();
  const { openPortal, loading: portalLoading } = useStripePortal();

  const name = (user?.user_metadata?.full_name as string) || user?.email || "User";
  const initials = name[0]?.toUpperCase() ?? "U";
  const isPro = plan === "pro" || stripePlan === "pro";

  /* Real council stats from the API */
  const { data: councilStats } = useGetCouncilStats({
    query: {
      enabled: !!user?.id,
      queryKey: [...getGetCouncilStatsQueryKey(), user?.id],
      staleTime: 60_000,
    },
  });

  /* Persist notification toggles to localStorage */
  const handleEmailDigest = useCallback((v: boolean) => {
    setEmailDigest(v);
    localStorage.setItem("council_notif_email", String(v));
  }, []);
  const handleWeeklyDigest = useCallback((v: boolean) => {
    setWeeklyDigest(v);
    localStorage.setItem("council_notif_weekly", String(v));
  }, []);

  /* Compute derived values */
  const freePlanTotal = 5;
  const councilsRemaining = creditsUnavailable ? null : (credits ?? 0);
  const councilsUsed = creditsUnavailable ? null : (creditsUsed ?? 0);
  const totalAllotment = isPro ? 100 : freePlanTotal;
  const usedCount = isPro
    ? Math.min(councilsUsed ?? 0, 100)
    : Math.min(councilsUsed ?? 0, freePlanTotal);
  const usagePct = totalAllotment > 0 ? Math.min((usedCount / totalAllotment) * 100, 100) : 0;
  const isZeroCredits = !creditsUnavailable && (councilsRemaining ?? 0) <= 0;

  /* Account stats — use real API data where available */
  const totalCouncils = useMemo(() => {
    if (councilStats?.totalSessions !== undefined) return councilStats.totalSessions;
    if (creditsUnavailable) return "—";
    const fromTx = transactions.filter(t => t.action_type === "query_full").length;
    return fromTx || (councilsUsed ?? 0);
  }, [councilStats, transactions, councilsUsed, creditsUnavailable]);

  const completedCouncils = councilStats?.completedSessions ?? null;

  /* Referral link */
  const referralLink = `${window.location.origin}?ref=${user?.id?.slice(0, 8) ?? "council"}`;
  const handleCopyReferral = () => {
    navigator.clipboard.writeText(referralLink).then(() => {
      setReferralCopied(true);
      toast.success("Referral link copied!");
      setTimeout(() => setReferralCopied(false), 2000);
    });
  };

  const handleUpgrade = () => setLocation("/pricing");

  const handlePortal = async () => {
    try {
      await openPortal();
    } catch (err: any) {
      toast.error(err.message ?? "Failed to open billing portal. Please try again.");
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("credit_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => { if (data) setTransactions(data); });
  }, [user?.id]);

  const handleSignOut = async () => {
    try { await signOut(); setLocation("/"); }
    catch { toast.error("Failed to sign out. Please try again."); }
  };

  const handleDeleteAccount = async () => {
    if (!deleteConfirm) { setDeleteConfirm(true); return; }
    if (!user?.id) return;
    setDeleteConfirm(false);
    try {
      // Delete all council sessions from the database
      await deleteAllSessions.mutateAsync();
      // Best-effort cleanup of Supabase profile data
      await Promise.allSettled([
        supabase.from("credit_transactions").delete().eq("user_id", user.id),
        supabase.from("user_credits").delete().eq("user_id", user.id),
        supabase.from("user_profiles").delete().eq("id", user.id),
      ]);
      await signOut();
      toast.success("Account deleted. Sorry to see you go.");
    } catch {
      toast.error("Something went wrong deleting your account. Please try again.");
    }
  };

  return (
    <Shell>
      <div className="max-w-2xl mx-auto space-y-8 pb-16">

        {/* ── Page header ── */}
        <div>
          <div className="flex items-center gap-3 mb-1">
            <SettingsIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Account & Billing</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Manage your profile, plan, and preferences.
          </p>
        </div>

        {/* ── Account ── */}
        <Section icon={User} title="Account" description="Your profile and authentication">
          <div className="px-6 py-5 bg-card flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center text-lg font-bold text-primary shrink-0 overflow-hidden">
              {user?.user_metadata?.avatar_url
                ? <img src={user.user_metadata.avatar_url as string} className="w-full h-full object-cover" alt="" />
                : initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground truncate">{name}</div>
              <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
              <div className="mt-1">
                <span className={cn(
                  "text-[11px] px-2 py-0.5 rounded-full font-semibold border",
                  isPro
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
                    : "bg-primary/10 border-primary/20 text-primary"
                )}>
                  {isPro ? "⭐ Pro" : "Free Plan"}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 text-xs border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={handleSignOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </Section>

        {/* ── Account Statistics ── */}
        <Section icon={BarChart3} title="Your Council Stats" description="Impact of your decision sessions">
          <div className="px-6 py-5 bg-card">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard icon={Brain} label="Total Councils Run" value={totalCouncils} color="text-primary" />
              <StatCard icon={TrendingUp} label="Completed Sessions" value={completedCouncils ?? "—"} color="text-success" />
              <StatCard icon={Target} label="Decisions Saved" value={totalCouncils} color="text-amber-500" />
              <StatCard icon={FileText} label="Reports Exported" value={0} color="text-muted-foreground" />
            </div>
            <div className="mt-4 flex items-center gap-2 p-3 rounded-lg bg-primary/5 border border-primary/15">
              <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Average Council session saves 2–5 hours</span> of independent research and comparison.
              </p>
            </div>
          </div>
        </Section>

        {/* ── Usage & Plan ── */}
        <Section icon={Zap} title="Usage & Plan" description="Your councils this period and current plan">

          {/* Councils progress */}
          <div className="px-6 py-5 bg-card space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-sm font-semibold text-foreground">Councils Remaining</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {isPro ? "Monthly limit" : "Free plan allowance"}
                </div>
              </div>
              <div className="text-right">
                <span className={cn(
                  "text-2xl font-bold tabular-nums",
                  isZeroCredits ? "text-destructive"
                  : (councilsRemaining ?? 0) <= 1 ? "text-warning"
                  : "text-success"
                )}>
                  {creditsUnavailable ? "—" : councilsRemaining}
                </span>
                <span className="text-sm text-muted-foreground"> / {totalAllotment}</span>
              </div>
            </div>

            {/* Progress bar */}
            {!creditsUnavailable && (
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      usagePct >= 100 ? "bg-destructive"
                      : usagePct >= 60 ? "bg-warning"
                      : "bg-success"
                    )}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{usedCount} used</span>
                  <span>{totalAllotment - usedCount} remaining</span>
                </div>
              </div>
            )}
          </div>

          {/* Zero credits callout */}
          {isZeroCredits && (
            <ZeroCreditsState onUpgrade={handleUpgrade} />
          )}

          {/* Plan comparison cards */}
          {!isZeroCredits && (
            <div className="px-6 py-5 bg-card">
              <div className="grid sm:grid-cols-2 gap-4">

                {/* Free plan */}
                <div className={cn(
                  "rounded-xl border p-5 space-y-4",
                  !isPro ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20" : "border-border bg-muted/30"
                )}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Current</div>
                      <div className="text-lg font-bold text-foreground mt-0.5">Free</div>
                    </div>
                    {!isPro && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-semibold border border-primary/25">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    <PlanFeature included={true}>5 Council Sessions</PlanFeature>
                    <PlanFeature included={true}>Consensus Analysis</PlanFeature>
                    <PlanFeature included={true}>Decision Confidence</PlanFeature>
                    <PlanFeature included={true}>Action Plans</PlanFeature>
                    <PlanFeature included={false}>PDF Exports</PlanFeature>
                    <PlanFeature included={false}>Decision Memory</PlanFeature>
                    <PlanFeature included={false}>Advanced Templates</PlanFeature>
                    <PlanFeature included={false}>Unlimited History</PlanFeature>
                  </div>
                </div>

                {/* Pro plan */}
                <div className={cn(
                  "rounded-xl border p-5 space-y-4 relative overflow-hidden",
                  isPro ? "border-amber-500/40 bg-amber-500/5 ring-1 ring-amber-500/20" : "border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10"
                )}>
                  {/* Glow accent */}
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/10 rounded-full blur-2xl -translate-y-8 translate-x-8 pointer-events-none" />
                  <div className="flex items-center justify-between relative">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-primary font-medium uppercase tracking-wide">
                        <Star className="h-3 w-3" />
                        Recommended
                      </div>
                      <div className="text-lg font-bold text-foreground mt-0.5">Pro</div>
                    </div>
                    {isPro && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 font-semibold border border-amber-500/25">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="space-y-2 relative">
                    <PlanFeature included={true}>100 Councils Per Month</PlanFeature>
                    <PlanFeature included={true}>PDF Exports</PlanFeature>
                    <PlanFeature included={true}>Decision Memory</PlanFeature>
                    <PlanFeature included={true}>Advanced Templates</PlanFeature>
                    <PlanFeature included={true}>Full History</PlanFeature>
                    <PlanFeature included={true}>Priority Processing</PlanFeature>
                    <PlanFeature included={true}>Future Premium Features</PlanFeature>
                  </div>
                  {!isPro && (
                    <Button size="sm" className="w-full gap-1.5 relative" onClick={handleUpgrade}>
                      <Crown className="h-3.5 w-3.5" />
                      Unlock More Councils
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </Section>

        {/* ── Subscription & Billing ── */}
        <Section icon={CreditCard} title="Subscription & Billing" description="Manage your plan and payment details">
          <Row label="Current Plan" description="Your active subscription">
            <span className={cn(
              "text-xs px-2.5 py-1 rounded-full font-semibold border capitalize",
              isPro
                ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
                : "bg-muted border-border text-muted-foreground"
            )}>
              {plan}
            </span>
          </Row>
          <Row label="Usage This Month" description="Councils run this billing period">
            <span className="text-sm font-mono text-foreground">{creditsUnavailable ? "—" : usedCount} / {totalAllotment}</span>
          </Row>
          <Row label="Next Renewal Date" description="When your plan resets">
            <span className="text-xs text-muted-foreground">
              {subscription?.currentPeriodEnd
                ? format(new Date(subscription.currentPeriodEnd * 1000), "MMM d, yyyy")
                : "—"}
            </span>
          </Row>
          {subscription?.cancelAtPeriodEnd && (
            <div className="px-6 py-3 bg-warning/5 border-t border-warning/20">
              <p className="text-xs text-warning font-medium">
                Your subscription cancels at the end of the billing period and will not renew.
              </p>
            </div>
          )}
          <div className="px-6 py-4 bg-card flex flex-col sm:flex-row gap-3">
            {isPro ? (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={handlePortal}
                disabled={portalLoading}
              >
                {portalLoading
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <ExternalLink className="h-3.5 w-3.5" />}
                Manage Subscription
              </Button>
            ) : (
              <Button className="gap-1.5 flex-1 sm:flex-none" onClick={handleUpgrade}>
                <Crown className="h-3.5 w-3.5" />
                Upgrade to Pro
              </Button>
            )}
          </div>

          {/* Value reminder — only show for free users */}
          {!isPro && (
            <div className="px-6 py-4 bg-muted/20 border-t border-border/60">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-success/5 border border-success/20">
                <Sparkles className="h-4 w-4 text-success shrink-0" />
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Make better decisions faster.</span>
                  {" "}Unlock 100 councils, decision memory, and exportable reports.
                </p>
                <button
                  onClick={handleUpgrade}
                  className="ml-auto text-xs font-semibold text-primary hover:underline whitespace-nowrap flex items-center gap-1"
                >
                  Upgrade <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}
        </Section>

        {/* ── Referral Program ── */}
        <Section icon={Gift} title="Invite Friends" description="Earn bonus councils for every successful referral">
          <div className="px-6 py-5 bg-card space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                <Gift className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground mb-0.5">
                  Give a friend access to Council
                </div>
                <div className="text-xs text-muted-foreground">
                  For every successful referral, you both get <span className="font-semibold text-foreground">+3 Bonus Council Sessions</span>.
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <div className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-border bg-muted/30 text-xs text-muted-foreground font-mono truncate select-all">
                {referralLink}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs shrink-0"
                onClick={handleCopyReferral}
              >
                {referralCopied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                {referralCopied ? "Copied!" : "Copy link"}
              </Button>
            </div>
          </div>
        </Section>

        {/* ── Appearance ── */}
        <Section icon={Palette} title="Appearance" description="Customize the visual experience">
          <Row label="Theme" description="Choose between light, dark, or system default">
            <div className="flex gap-2">
              <ThemeOption value="light" current={theme} icon={Sun} label="Light" onSelect={setTheme} />
              <ThemeOption value="dark" current={theme} icon={Moon} label="Dark" onSelect={setTheme} />
              <ThemeOption value="system" current={theme} icon={Monitor} label="System" onSelect={setTheme} />
            </div>
          </Row>
        </Section>

        {/* ── Notifications ── */}
        <Section icon={Bell} title="Notifications" description="Email preferences">
          <Row label="Session ready" description="Email me when a session is ready">
            <Toggle checked={emailDigest} onChange={setEmailDigest} />
          </Row>
          <Row label="Weekly digest" description="Get a weekly summary of your decisions">
            <Toggle checked={weeklyDigest} onChange={setWeeklyDigest} />
          </Row>
          <div className="px-6 py-3 bg-muted/20">
            <p className="text-[11px] text-muted-foreground">Email notifications — coming soon.</p>
          </div>
        </Section>

        {/* ── Data & Privacy ── */}
        <Section icon={Shield} title="Data & Privacy" description="Manage your data and account">
          <Row label="Export Decision History" description="Download your saved decisions, council reports, confidence scores, and recommendations">
            <Button variant="outline" size="sm" className="text-xs gap-1.5"
              onClick={() => toast.info("Export coming soon.")}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
          </Row>
          <Row
            label="Delete account"
            description={deleteConfirm ? "Click again to confirm — this cannot be undone" : "Permanently delete your account and all data"}
          >
            <Button
              variant="outline"
              size="sm"
              className={cn("text-xs gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10", deleteConfirm && "bg-destructive/10")}
              onClick={handleDeleteAccount}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleteConfirm ? "Confirm delete" : "Delete account"}
            </Button>
          </Row>
        </Section>

        {/* ── Recent activity ── */}
        {transactions.length > 0 && (
          <Section icon={FileText} title="Recent Activity" description="Your latest credit transactions">
            <div className="px-6 py-4 bg-card space-y-1">
              {transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <div>
                    <div className="text-xs font-medium text-foreground">{ACTION_LABELS[t.action_type] ?? t.action_type}</div>
                    <div className="text-[11px] text-muted-foreground">{format(new Date(t.created_at), "MMM d, yyyy · h:mm a")}</div>
                  </div>
                  <span className={cn("text-xs font-bold font-mono", t.credits_changed > 0 ? "text-success" : "text-destructive")}>
                    {t.credits_changed > 0 ? "+" : ""}{t.credits_changed}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* ── About ── */}
        <Section icon={Info} title="About Council" description="Product information">
          <Row label="Version" description="Current release"><span className="font-mono text-xs text-muted-foreground">1.0.0</span></Row>
          <Row label="Architecture" description="How Council works"><span className="text-xs text-muted-foreground">3 models → synthesis</span></Row>
          <div className="px-6 py-4 bg-card">
            <p className="text-xs text-muted-foreground">
              Council runs GPT-4.1, GPT-4o, and GPT-4.5 in parallel as independent experts, then a second GPT-4.1 instance synthesizes their responses into a decision-ready analysis.
            </p>
          </div>
        </Section>

      </div>
    </Shell>
  );
}
