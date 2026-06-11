import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ReactNode } from "react";
import { useTheme } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { useCredits } from "@/hooks/use-credits";
import { useListCouncilSessions } from "@workspace/api-client-react";
import {
  Hexagon, Plus, History, Settings, CreditCard,
  Zap, LogOut, Menu, X, ChevronRight, User,
  LayoutDashboard, Brain, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";

function CreditsPill({ credits, unavailable }: { credits: number | null; unavailable: boolean }) {
  const [, setLocation] = useLocation();
  if (credits === null || unavailable) return null;
  const color =
    credits > 10 ? "text-success border-success/30 bg-success/10"
    : credits >= 3 ? "text-warning border-warning/30 bg-warning/10"
    : "text-destructive border-destructive/30 bg-destructive/10";
  return (
    <button
      onClick={() => setLocation("/pricing")}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium w-full justify-center transition-opacity hover:opacity-80",
        color
      )}
      title="View plans"
    >
      <Zap className="h-3 w-3" />
      {credits} credit{credits !== 1 ? "s" : ""} remaining
    </button>
  );
}

function ProfileDropdown({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [onClose]);

  const name = (user?.user_metadata?.full_name as string) || user?.email || "User";
  const email = user?.email ?? "";
  const initials = name[0]?.toUpperCase() ?? "U";

  return (
    <div
      ref={ref}
      className="absolute bottom-full left-2 right-2 mb-2 bg-card border border-border rounded-xl shadow-xl p-3 space-y-3 z-50"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center text-sm font-bold text-primary shrink-0">
          {user?.user_metadata?.avatar_url ? (
            <img src={user.user_metadata.avatar_url as string} className="w-full h-full rounded-full object-cover" alt="" />
          ) : initials}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground truncate">{name}</div>
          <div className="text-xs text-muted-foreground truncate">{email}</div>
        </div>
      </div>
      <button
        onClick={async () => { onClose(); await signOut(); }}
        className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
      >
        <LogOut className="h-4 w-4" />
        Sign out
      </button>
    </div>
  );
}

function NavItem({
  icon: Icon, label, isActive, onClick, badge,
}: {
  icon: React.ElementType; label: string; isActive: boolean;
  onClick: () => void; badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left",
        isActive
          ? "bg-primary/10 text-primary font-medium"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {badge && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold">
          {badge}
        </span>
      )}
    </button>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { resolvedTheme: _resolvedTheme } = useTheme();
  const { user } = useAuth();
  const { credits, creditsUnavailable } = useCredits();
  const { data: sessions } = useListCouncilSessions();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const recentSessions = sessions?.slice(0, 5) ?? [];

  const nav = (
    <nav className="px-3 py-2 space-y-0.5">
      <NavItem
        icon={LayoutDashboard}
        label="Dashboard"
        isActive={location === "/"}
        onClick={() => { setLocation("/"); setMobileOpen(false); }}
      />
      <NavItem
        icon={Brain}
        label="Decision Memory"
        isActive={location === "/history"}
        onClick={() => { setLocation("/history"); setMobileOpen(false); }}
        badge="Pro"
      />
      <NavItem
        icon={History}
        label="History"
        isActive={location === "/history"}
        onClick={() => { setLocation("/history"); setMobileOpen(false); }}
      />
      <NavItem
        icon={Settings}
        label="Settings"
        isActive={location === "/settings"}
        onClick={() => { setLocation("/settings"); setMobileOpen(false); }}
      />
    </nav>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-4 pt-5 pb-4 border-b border-border/60">
        <Link href="/" onClick={() => setMobileOpen(false)}>
          <span className="flex items-center gap-2.5 group">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 group-hover:bg-primary/15 transition-colors shrink-0">
              <Hexagon className="h-4 w-4 text-primary" />
            </div>
            <span className="font-bold text-sm tracking-tight text-foreground">Council</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold ml-auto">AI</span>
          </span>
        </Link>
      </div>

      {/* New Council */}
      <div className="px-3 pt-4 pb-2">
        <Button
          className="w-full h-9 gap-2 text-sm font-medium"
          onClick={() => { setLocation("/"); setMobileOpen(false); }}
        >
          <Plus className="h-4 w-4" />
          New Council
        </Button>
      </div>

      {/* Nav items */}
      <div className="px-0">
        <div className="px-4 pb-1.5 pt-3">
          <span className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">Navigate</span>
        </div>
        {nav}
      </div>

      {/* Recent sessions */}
      <div className="px-3 flex-1 overflow-y-auto mt-2">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-wider">Recent</span>
          {(sessions?.length ?? 0) > 5 && (
            <button
              onClick={() => { setLocation("/history"); setMobileOpen(false); }}
              className="text-[11px] text-primary hover:underline"
            >
              View all
            </button>
          )}
        </div>

        {recentSessions.length === 0 ? (
          <div className="px-1 py-3 space-y-1.5">
            <p className="text-xs text-muted-foreground/50 italic">No decisions yet</p>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/40">
              <Sparkles className="h-3 w-3" />
              Start with a template
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            {recentSessions.map((s) => {
              const isActive = location === `/session/${s.id}`;
              return (
                <button
                  key={s.id}
                  onClick={() => { setLocation(`/session/${s.id}`); setMobileOpen(false); }}
                  className={cn(
                    "w-full text-left px-2.5 py-2 rounded-lg transition-colors group",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <ChevronRight className="h-3 w-3 shrink-0 opacity-50" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">
                        {s.query.length > 40 ? s.query.slice(0, 40) + "…" : s.query}
                      </div>
                      <div className="text-[10px] opacity-60 mt-0.5">
                        {formatDistanceToNow(new Date(s.createdAt), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom */}
      <div className="px-3 pb-4 pt-3 border-t border-border/60 space-y-3">
        <CreditsPill credits={credits} unavailable={creditsUnavailable} />

        <div className="flex items-center justify-between relative">
          <div className="relative">
            {profileOpen && <ProfileDropdown onClose={() => setProfileOpen(false)} />}
            <button
              onClick={() => setProfileOpen(v => !v)}
              className={cn(
                "flex items-center justify-center w-8 h-8 rounded-lg transition-colors",
                profileOpen
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )}
              title="Profile"
            >
              {user?.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url as string} className="w-6 h-6 rounded-full object-cover" alt="" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </button>
          </div>

          <button
            onClick={() => { setLocation("/pricing"); setMobileOpen(false); }}
            className={cn(
              "flex items-center justify-center w-8 h-8 rounded-lg transition-colors",
              location === "/pricing"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
            title="Upgrade"
          >
            <CreditCard className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background text-foreground font-sans overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 border-r border-border bg-card">
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 flex flex-col border-r border-border bg-card transition-transform duration-200 md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <div className="md:hidden flex items-center h-12 px-4 border-b border-border bg-card/80 backdrop-blur-md shrink-0">
          <button
            onClick={() => setMobileOpen(v => !v)}
            className="text-muted-foreground hover:text-foreground transition-colors mr-3"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <div className="flex items-center gap-2">
            <Hexagon className="h-4 w-4 text-primary" />
            <span className="font-semibold text-sm">Council</span>
          </div>
        </div>

        <main className="flex-1 overflow-y-auto px-4 md:px-8 py-6 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
