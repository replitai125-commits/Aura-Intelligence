import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { Hexagon, Loader2, Moon, Sun, Eye, EyeOff, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4" />
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853" />
      <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05" />
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58Z" fill="#EA4335" />
    </svg>
  );
}

type Mode = "signin" | "signup" | "confirm";

export default function Login() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Always redirect through a stable domain so Supabase's allowed-URL rules match.
  // Priority:
  //   1. VITE_APP_URL — explicitly set production/custom domain
  //   2. VITE_REPLIT_DOMAINS — injected at build time; use first .replit.app entry (production)
  //   3. window.location.origin — fallback (works in production, may fail in Replit dev preview)
  const appBase = (() => {
    const explicit = (import.meta.env.VITE_APP_URL as string | undefined)?.replace(/\/$/, "");
    if (explicit) return explicit;
    const replitDomains = ((import.meta.env.VITE_REPLIT_DOMAINS as string | undefined) ?? "")
      .split(",").map(d => d.trim()).filter(Boolean);
    const stableDomain = replitDomains.find(d => d.endsWith(".replit.app"));
    if (stableDomain) return `https://${stableDomain}`;
    return window.location.origin;
  })();
  const redirectUrl = `${appBase}/auth/callback`;

  useEffect(() => {
    if (user) setLocation("/");
  }, [user, setLocation]);

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectUrl },
    });
    if (error) {
      setError(error.message);
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectUrl },
      });
      if (error) {
        setError(error.message);
      } else {
        setMode("confirm");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      }
    }
    setLoading(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(redirectUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (mode === "confirm") {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
        <Header resolvedTheme={resolvedTheme} setTheme={setTheme} />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-sm text-center space-y-4">
            <div className="flex items-center justify-center mb-2">
              <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20">
                <Hexagon className="h-7 w-7 text-primary" />
              </div>
            </div>
            <h1 className="text-xl font-bold tracking-tight">Check your email</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>.
              Click it to activate your account, then come back and sign in.
            </p>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { setMode("signin"); setError(null); }}
            >
              Back to sign in
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Header resolvedTheme={resolvedTheme} setTheme={setTheme} />

      <main className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-5">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center mb-4">
              <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20">
                <Hexagon className="h-7 w-7 text-primary" />
              </div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome to Council</h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
              Three AI models analyze your question in parallel, then synthesize a decision-ready answer.
            </p>
          </div>

          <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
            {/* Mode toggle */}
            <div className="flex rounded-lg border border-border p-1 gap-1 bg-muted/40">
              <button
                type="button"
                onClick={() => { setMode("signin"); setError(null); }}
                className={`flex-1 text-sm font-medium py-1.5 rounded-md transition-all ${
                  mode === "signin"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => { setMode("signup"); setError(null); }}
                className={`flex-1 text-sm font-medium py-1.5 rounded-md transition-all ${
                  mode === "signup"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Sign up
              </button>
            </div>

            {/* Google button */}
            <Button
              type="button"
              variant="outline"
              className="w-full h-10 gap-2.5 border-border/80 hover:bg-muted/60 font-medium text-sm"
              onClick={handleGoogle}
              disabled={googleLoading || loading}
            >
              {googleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
              Continue with Google
            </Button>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-border/60" />
              <span className="text-[11px] text-muted-foreground uppercase tracking-wide">or</span>
              <div className="flex-1 h-px bg-border/60" />
            </div>

            {/* Email/password form */}
            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-medium text-muted-foreground">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading || googleLoading}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium text-muted-foreground">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    disabled={loading || googleLoading}
                    className="h-9 text-sm pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="w-full h-9 text-sm font-medium"
                disabled={loading || googleLoading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : mode === "signup" ? (
                  "Create account"
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>

            {/* Redirect URL hint */}
            <div className="pt-1 space-y-1.5 border-t border-border/50">
              <p className="text-[10px] text-muted-foreground text-center">
                Supabase → Auth → Redirect URLs must include:
              </p>
              <div className="flex items-center gap-2 bg-muted/50 border border-border/60 rounded-md px-2.5 py-1.5">
                <code className="text-[10px] text-muted-foreground flex-1 break-all leading-relaxed">
                  {redirectUrl}
                </code>
                <button
                  onClick={handleCopy}
                  className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                  title="Copy"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Header({
  resolvedTheme,
  setTheme,
}: {
  resolvedTheme: string;
  setTheme: (t: string) => void;
}) {
  return (
    <header className="w-full border-b border-border bg-card/80 backdrop-blur-md">
      <div className="max-w-screen-xl mx-auto flex h-14 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 border border-primary/20">
            <Hexagon className="h-4 w-4 text-primary" />
          </div>
          <span className="font-semibold text-sm tracking-tight">Council</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
