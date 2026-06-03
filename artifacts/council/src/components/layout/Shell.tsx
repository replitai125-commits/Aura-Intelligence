import { Link, useLocation } from "wouter";
import { ReactNode } from "react";
import { useTheme } from "@/hooks/use-theme";
import { useAuth } from "@/hooks/use-auth";
import { useCredits } from "@/hooks/use-credits";
import {
  Hexagon, LayoutDashboard, History, Settings,
  Moon, Sun, Plus, LogOut, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  icon: React.ElementType;
  label: string;
  active: boolean;
}

function NavLink({ href, icon: Icon, label, active }: NavLinkProps) {
  return (
    <Link href={href}>
      <span className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-150",
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
      )}>
        <Icon className="h-4 w-4" />
        <span className="hidden sm:inline">{label}</span>
      </span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { resolvedTheme, setTheme } = useTheme();
  const { user, signOut } = useAuth();
  const { credits, loading: creditsLoading } = useCredits();

  const toggleTheme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark");

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Top Nav */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/80 backdrop-blur-md supports-[backdrop-filter]:bg-card/60">
        <div className="max-w-screen-xl mx-auto flex h-14 items-center gap-4 px-4 md:px-6">

          {/* Logo */}
          <Link href="/">
            <span className="flex items-center gap-2.5 mr-2 shrink-0 group">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 group-hover:bg-primary/15 transition-colors">
                <Hexagon className="h-4 w-4 text-primary" />
              </div>
              <span className="font-semibold text-sm tracking-tight text-foreground">Council</span>
            </span>
          </Link>

          {/* Nav links */}
          <nav className="flex items-center gap-1">
            <NavLink href="/" icon={LayoutDashboard} label="Dashboard" active={location === "/"} />
            <NavLink href="/history" icon={History} label="History" active={location === "/history"} />
            <NavLink href="/settings" icon={Settings} label="Settings" active={location === "/settings"} />
          </nav>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-2">
            {/* New Session */}
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs hidden sm:flex border-border/60"
              onClick={() => setLocation("/")}
            >
              <Plus className="h-3.5 w-3.5" />
              New Session
            </Button>

            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={toggleTheme}
              title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {resolvedTheme === "dark"
                ? <Sun className="h-4 w-4" />
                : <Moon className="h-4 w-4" />
              }
            </Button>

            {/* Credits pill */}
            {!creditsLoading && credits !== null && (
              <div className={cn(
                "hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
                credits === 0
                  ? "bg-destructive/10 border-destructive/20 text-destructive"
                  : credits <= 3
                    ? "bg-warning/10 border-warning/20 text-warning"
                    : "bg-primary/8 border-primary/15 text-primary"
              )}>
                <Zap className="h-3 w-3" />
                {credits} credit{credits !== 1 ? "s" : ""}
              </div>
            )}

            {/* User avatar + sign out */}
            {user && (
              <div className="flex items-center gap-1.5 pl-1 border-l border-border/60">
                <div
                  className="w-7 h-7 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center text-xs font-semibold text-primary select-none"
                  title={user.email ?? ""}
                >
                  {(user.user_metadata?.full_name as string)?.[0]?.toUpperCase() ?? user.email?.[0]?.toUpperCase() ?? "?"}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                  onClick={signOut}
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-screen-xl mx-auto w-full px-4 md:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
