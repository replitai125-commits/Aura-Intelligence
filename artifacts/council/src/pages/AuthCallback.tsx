import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Hexagon, AlertCircle, Copy, Check, ExternalLink } from "lucide-react";

function CopyLine({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex items-center gap-2 bg-muted border border-border rounded-md px-3 py-2 text-left">
      <code className="text-xs text-foreground break-all flex-1">{value}</code>
      <button onClick={copy} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-bold text-foreground uppercase tracking-wide">{label}</p>
      {children}
    </div>
  );
}

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (user) setLocation("/");
  }, [user, setLocation]);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, []);

  if (timedOut && !user) {
    // Try to get the production domain from the env var injected at build time.
    const replitDomains = import.meta.env.VITE_REPLIT_DOMAINS as string ?? "";
    const productionDomain = replitDomains
      ? replitDomains.split(",").map((d: string) => d.trim()).find((d: string) => d.includes(".replit.app")) ?? replitDomains.split(",")[0]?.trim()
      : null;

    const productionCallback = productionDomain
      ? `https://${productionDomain}/auth/callback`
      : null;

    const currentCallback = `${window.location.origin}/auth/callback`;

    // Build a deduplicated list of specific callback URLs to add
    const specificCallbacks = Array.from(
      new Set([productionCallback, currentCallback].filter(Boolean) as string[])
    );

    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-6 font-sans px-6 py-12">
        <AlertCircle className="h-10 w-10 text-destructive shrink-0" />

        <div className="text-center space-y-1 max-w-md">
          <p className="text-base font-semibold text-foreground">Sign-in failed</p>
          <p className="text-sm text-muted-foreground">
            Supabase rejected the redirect URL. Follow these steps to fix it once.
          </p>
        </div>

        <div className="w-full max-w-lg space-y-5 text-sm">

          {/* STEP 1 — Site URL */}
          <div className="border border-border rounded-xl p-4 space-y-3 bg-card">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold shrink-0">1</span>
              <span className="font-semibold text-foreground">Set your Site URL</span>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              In Supabase → Authentication → URL Configuration, set <strong className="text-foreground">Site URL</strong> to your <em>real</em> app domain — never a wildcard pattern. Use the production URL:
            </p>
            {productionCallback ? (
              <div className="pl-7">
                <CopyLine value={productionCallback.replace("/auth/callback", "")} />
              </div>
            ) : (
              <p className="text-xs text-amber-500 pl-7">Deploy your app first to get a permanent <code>.replit.app</code> domain.</p>
            )}
          </div>

          {/* STEP 2 — Redirect URLs */}
          <div className="border border-border rounded-xl p-4 space-y-3 bg-card">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-[11px] font-bold shrink-0">2</span>
              <span className="font-semibold text-foreground">Add to Redirect URLs allow list</span>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              Under <strong className="text-foreground">Redirect URLs</strong> (not Site URL), add each of these. Wildcards here are fine — they only control what's <em>allowed</em>, not where Supabase redirects:
            </p>
            <div className="pl-7 space-y-2">
              <CopyLine value="https://*.replit.dev/**" />
              <CopyLine value="https://*.replit.app/**" />
              {specificCallbacks.map((url) => (
                <CopyLine key={url} value={url} />
              ))}
            </div>
          </div>

          {/* STEP 3 — Mobile note */}
          <div className="border border-amber-500/20 rounded-xl p-4 space-y-2 bg-amber-500/5">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white text-[11px] font-bold shrink-0">3</span>
              <span className="font-semibold text-foreground">Mobile browsers</span>
            </div>
            <p className="text-xs text-muted-foreground pl-7">
              The Replit dev preview URL (<code className="bg-muted px-1 py-0.5 rounded text-[11px]">*.sisko.replit.dev</code>) only works inside Replit. On mobile, use the published app URL:
            </p>
            {productionCallback && (
              <div className="pl-7">
                <CopyLine value={productionCallback.replace("/auth/callback", "")} />
              </div>
            )}
          </div>

          <a
            href="https://supabase.com/dashboard/project/_/auth/url-configuration"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs text-primary hover:underline"
          >
            Open Supabase URL Configuration
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <button
          onClick={() => setLocation("/")}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back to sign in
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center font-sans">
      <div className="flex items-center gap-3 text-muted-foreground">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 animate-pulse">
          <Hexagon className="h-4 w-4 text-primary" />
        </div>
        <span className="text-sm font-medium">Signing you in…</span>
      </div>
    </div>
  );
}
