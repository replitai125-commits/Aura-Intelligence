import { useState, useCallback } from "react";
import { Shell } from "@/components/layout/Shell";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/hooks/use-theme";
import {
  useGetCouncilStats,
  getGetCouncilStatsQueryKey,
} from "@workspace/api-client-react";
import {
  Settings as SettingsIcon, Palette, Info, Sun, Moon, Monitor,
  Bell, Brain, Target, BarChart3, Clock, TrendingUp, FileText, Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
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

/* ── Main page ── */
export default function Settings() {
  const { theme, setTheme } = useTheme();
  const [emailDigest, setEmailDigest] = useState(() =>
    localStorage.getItem("council_notif_email") === "true"
  );
  const [weeklyDigest, setWeeklyDigest] = useState(() =>
    localStorage.getItem("council_notif_weekly") === "true"
  );

  const { data: councilStats } = useGetCouncilStats({
    query: {
      queryKey: [...getGetCouncilStatsQueryKey()],
      staleTime: 60_000,
    },
  });

  const handleEmailDigest = useCallback((v: boolean) => {
    setEmailDigest(v);
    localStorage.setItem("council_notif_email", String(v));
  }, []);
  const handleWeeklyDigest = useCallback((v: boolean) => {
    setWeeklyDigest(v);
    localStorage.setItem("council_notif_weekly", String(v));
  }, []);

  const totalCouncils = councilStats?.totalSessions ?? "—";
  const completedCouncils = councilStats?.completedSessions ?? "—";

  return (
    <Shell>
      <div className="max-w-2xl mx-auto space-y-8 pb-16">

        {/* ── Page header ── */}
        <div>
          <div className="flex items-center gap-3 mb-1">
            <SettingsIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Customize your Council experience.
          </p>
        </div>

        {/* ── Council Stats ── */}
        <Section icon={BarChart3} title="Your Council Stats" description="Impact of your decision sessions">
          <div className="px-6 py-5 bg-card">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard icon={Brain} label="Total Councils Run" value={totalCouncils} color="text-primary" />
              <StatCard icon={TrendingUp} label="Completed Sessions" value={completedCouncils} color="text-success" />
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
            <Toggle checked={emailDigest} onChange={handleEmailDigest} />
          </Row>
          <Row label="Weekly digest" description="Get a weekly summary of your decisions">
            <Toggle checked={weeklyDigest} onChange={handleWeeklyDigest} />
          </Row>
          <div className="px-6 py-3 bg-muted/20">
            <p className="text-[11px] text-muted-foreground">Email notifications — coming soon.</p>
          </div>
        </Section>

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
