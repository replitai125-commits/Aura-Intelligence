import { Shell } from "@/components/layout/Shell";
import { useTheme } from "@/hooks/use-theme";
import type { Theme } from "@/hooks/use-theme";
import { Settings as SettingsIcon, Palette, Cpu, LayoutGrid, Info, Sun, Moon, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}

function SettingsSection({ icon: Icon, title, description, children }: SettingsSectionProps) {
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
      <div className="divide-y divide-border/60">
        {children}
      </div>
    </div>
  );
}

interface SettingsRowProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}

function SettingsRow({ label, description, children }: SettingsRowProps) {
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

interface ThemeOptionProps {
  value: Theme;
  current: Theme;
  icon: React.ElementType;
  label: string;
  onSelect: (t: Theme) => void;
}

function ThemeOption({ value, current, icon: Icon, label, onSelect }: ThemeOptionProps) {
  const active = current === value;
  return (
    <button
      onClick={() => onSelect(value)}
      className={cn(
        "flex flex-col items-center gap-2 px-4 py-3 rounded-lg border text-xs font-medium transition-all duration-150",
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border bg-muted/30 text-muted-foreground hover:text-foreground hover:border-border/80"
      )}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}

const MODEL_ROLES = [
  { label: "Analyst", model: "gpt-4.1", provider: "OpenAI", description: "Evidence-based, logical, precise. Examines data and structure." },
  { label: "Strategist", model: "claude-sonnet-4-5", provider: "Anthropic", description: "Second-order thinking, trade-offs, long-term consequences." },
  { label: "Synthesizer", model: "gemini-1.5-pro", provider: "Google", description: "Cross-domain insights, novel framings, creative alternatives." },
];

export default function Settings() {
  const { theme, setTheme } = useTheme();

  return (
    <Shell>
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-1">
            <SettingsIcon className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Configure your Council workspace preferences.
          </p>
        </div>

        {/* Appearance */}
        <SettingsSection
          icon={Palette}
          title="Appearance"
          description="Customize the visual experience"
        >
          <SettingsRow
            label="Theme"
            description="Choose between light, dark, or system default"
          >
            <div className="flex gap-2">
              <ThemeOption value="light" current={theme} icon={Sun} label="Light" onSelect={setTheme} />
              <ThemeOption value="dark" current={theme} icon={Moon} label="Dark" onSelect={setTheme} />
              <ThemeOption value="system" current={theme} icon={Monitor} label="System" onSelect={setTheme} />
            </div>
          </SettingsRow>
        </SettingsSection>

        {/* Models */}
        <SettingsSection
          icon={Cpu}
          title="AI Models"
          description="The three models that form your Council"
        >
          {MODEL_ROLES.map((m) => (
            <SettingsRow key={m.label} label={m.label} description={m.description}>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-primary/70 font-medium">
                  {m.provider}
                </span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-muted border border-border text-muted-foreground">
                  {m.model}
                </span>
              </div>
            </SettingsRow>
          ))}
        </SettingsSection>

        {/* Analysis */}
        <SettingsSection
          icon={LayoutGrid}
          title="Analysis Behavior"
          description="How the Council approaches your queries"
        >
          <SettingsRow
            label="Query Mode"
            description="Automatically detected from your question"
          >
            <span className="text-xs text-muted-foreground">Auto-classify</span>
          </SettingsRow>
          <SettingsRow
            label="Parallel Analysis"
            description="All three models run simultaneously"
          >
            <span className="text-xs px-2.5 py-1 rounded-full bg-success/10 text-success border border-success/20 font-medium">
              Always on
            </span>
          </SettingsRow>
          <SettingsRow
            label="Synthesis Chair"
            description="Model that reads all three outputs and produces the final synthesis"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs px-2 py-0.5 rounded-md bg-primary/8 border border-primary/15 text-primary/70 font-medium">
                OpenAI
              </span>
              <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-muted border border-border text-muted-foreground">
                gpt-5.4
              </span>
            </div>
          </SettingsRow>
        </SettingsSection>

        {/* About */}
        <SettingsSection
          icon={Info}
          title="About Council"
          description="Product information"
        >
          <SettingsRow label="Version" description="Current release">
            <span className="font-mono text-xs text-muted-foreground">1.0.0</span>
          </SettingsRow>
          <SettingsRow label="Architecture" description="How Council works">
            <span className="text-xs text-muted-foreground">3 models → synthesis</span>
          </SettingsRow>
        </SettingsSection>
      </div>
    </Shell>
  );
}
