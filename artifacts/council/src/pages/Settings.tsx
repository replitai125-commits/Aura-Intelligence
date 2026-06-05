import { useState } from "react";
import { useLocation } from "wouter";
import { Shell } from "@/components/layout/Shell";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { useCredits } from "@/hooks/use-credits";
import { supabase } from "@/lib/supabase";
import {
  Settings as SettingsIcon, Palette, Cpu, Info, Sun, Moon, Monitor,
  User, Zap, Bell, Shield, LogOut, Trash2, Download, CreditCard
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface SectionProps { icon: React.ElementType; title: string; description: string; children: ReactNode; }
interface RowProps { label: string; description?: string; children: ReactNode; }
interface ThemeOptionProps { value: Theme; current: Theme; icon: React.ElementType; label: string; onSelect: (t: Theme) => void; }

import { ReactNode, useEffect } from "react";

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
    <div className="flex items-center justify-between px-6 py-4 bg-card">
      <div>
        <div className="text-sm font-medium text-foreground">{label}</div>
        {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <div className="ml-8 shrink-0">{children}</div>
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

interface Transaction {
  id: string;
  action_type: string;
  credits_changed: number;
  description: string;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  signup_bonus: "Signup bonus",
  query_full: "Full Council query",
  query_followup: "Follow-up question",
  purchase: "Credit purchase",
  referral: "Referral bonus",
};

const MODEL_ROLES = [
  { label: "Analyst", model: "gpt-4.1", provider: "OpenAI", description: "Evidence-based, logical, precise" },
  { label: "Strategist", model: "gpt-4o", provider: "OpenAI", description: "Second-order thinking, trade-offs" },
  { label: "Synthesizer", model: "gpt-4.5", provider: "OpenAI", description: "Cross-domain insights, creative alternatives" },
  { label: "Chair", model: "gpt-4.1", provider: "OpenAI", description: "Reads all outputs, produces synthesis" },
];

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { user, signOut } = useAuth();
  const { credits, creditsUsed, plan, creditsUnavailable } = useCredits();
  const [, setLocation] = useLocation();
  const [emailDigest, setEmailDigest] = useState(false);
  const [weeklyDigest, setWeeklyDigest] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const name = (user?.user_metadata?.full_name as string) || user?.email || "User";
  const initials = name[0]?.toUpperCase() ?? "U";

  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("credit_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => { if (data) setTransactions(data); });
  }, [user?.id]);

  const handleSignOut = async () => {
    try {
      await signOut();
      setLocation("/");
    } catch {
      toast.error("Failed to sign out. Please try again.");
    }
  };

  const handleDeleteAccount = async () => {
    if (!deleteConfirm) { setDeleteConfirm(true); return; }
    if (!user?.id) return;
    setDeleteConfirm(false);
    try {
      // Delete all user data from our tables (cascade order)
      await supabase.from("credit_transactions").delete().eq("user_id", user.id);
      await supabase.from("user_credits").delete().eq("user_id", user.id);
      await supabase.from("user_profiles").delete().eq("id", user.id);
      // Sign out locally — clears session
      await signOut();
      setLocation("/");
      toast.success("Account deleted. Sorry to see you go.");
    } catch {
      toast.error("Something went wrong deleting your account. Please try again.");
    }
  };

  return (
    <Shell>
      <div className="max-w-2xl mx-auto space-y-8 pb-16">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <SettingsIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          </div>
          <p className="text-muted-foreground text-sm">Manage your account, appearance, and preferences.</p>
        </div>

        {/* Account */}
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

        {/* Appearance */}
        <Section icon={Palette} title="Appearance" description="Customize the visual experience">
          <Row label="Theme" description="Choose between light, dark, or system default">
            <div className="flex gap-2">
              <ThemeOption value="light" current={theme} icon={Sun} label="Light" onSelect={setTheme} />
              <ThemeOption value="dark" current={theme} icon={Moon} label="Dark" onSelect={setTheme} />
              <ThemeOption value="system" current={theme} icon={Monitor} label="System" onSelect={setTheme} />
            </div>
          </Row>
        </Section>

        {/* AI Models */}
        <Section icon={Cpu} title="AI Models" description="Model selection is automatic and optimized for quality">
          {MODEL_ROLES.map((m) => (
            <Row key={m.label} label={m.label} description={m.description}>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-primary/70 font-medium">{m.provider}</span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-muted border border-border text-muted-foreground">{m.model}</span>
              </div>
            </Row>
          ))}
        </Section>

        {/* Usage & Credits */}
        <Section icon={Zap} title="Usage & Credits" description="Your current plan and credit activity">
          <Row label="Plan" description="Your current subscription tier">
            <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary font-semibold capitalize">{plan}</span>
          </Row>
          <Row label="Credits remaining" description="Available for Council queries">
            <span className={cn(
              "text-sm font-bold",
              creditsUnavailable ? "text-muted-foreground"
              : (credits ?? 0) > 10 ? "text-success"
              : (credits ?? 0) >= 3 ? "text-warning"
              : "text-destructive"
            )}>
              {creditsUnavailable ? "—" : (credits ?? "—")}
            </span>
          </Row>
          <Row label="Credits used" description="Total credits consumed">
            <span className="text-sm font-mono text-muted-foreground">
              {creditsUnavailable ? "—" : creditsUsed}
            </span>
          </Row>

          {/* Transactions */}
          {transactions.length > 0 && (
            <div className="px-6 py-4 bg-card space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Recent transactions</p>
              {transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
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
          )}

          <div className="px-6 py-4 bg-card">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setLocation("/pricing")}>
              <CreditCard className="h-3.5 w-3.5" />
              Buy more credits
            </Button>
          </div>
        </Section>

        {/* Notifications */}
        <Section icon={Bell} title="Notifications" description="Email preferences (UI preview — backend coming soon)">
          <Row label="Session ready" description="Email me when a session is ready">
            <Toggle checked={emailDigest} onChange={setEmailDigest} />
          </Row>
          <Row label="Weekly digest" description="Get a weekly summary of your decisions">
            <Toggle checked={weeklyDigest} onChange={setWeeklyDigest} />
          </Row>
        </Section>

        {/* Data & Privacy */}
        <Section icon={Shield} title="Data & Privacy" description="Manage your data">
          <Row label="Export data" description="Download all your sessions and data">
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

        {/* About */}
        <Section icon={Info} title="About Council" description="Product information">
          <Row label="Version" description="Current release"><span className="font-mono text-xs text-muted-foreground">1.0.0</span></Row>
          <Row label="Architecture" description="How Council works"><span className="text-xs text-muted-foreground">3 models → synthesis</span></Row>
          <div className="px-6 py-4 bg-card">
            <p className="text-xs text-muted-foreground">Council runs GPT-4.1, GPT-4o, and GPT-4.5 in parallel as independent experts, then a second GPT-4.1 instance synthesizes their responses into a decision-ready analysis.</p>
          </div>
        </Section>
      </div>
    </Shell>
  );
}
