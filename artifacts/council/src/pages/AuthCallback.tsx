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
    const currentUrl = `${window.location.origin}/auth/callback`;

    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-5 font-sans px-6 py-12">
        <AlertCircle className="h-10 w-10 text-destructive shrink-0" />

        <div className="text-center space-y-1 max-w-md">
          <p className="text-base font-semibold text-foreground">Sign-in failed</p>
          <p className="text-sm text-muted-foreground">
            Supabase rejected the redirect URL. You need to add the following URLs to your Supabase project.
          </p>
        </div>

        <div className="w-full max-w-md space-y-4">
          {/* Step 1 */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Step 1 — Go to Supabase
            </p>
            <a
              href="https://supabase.com/dashboard/project/_/auth/url-configuration"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-xs text-primary hover:underline"
            >
              Authentication → URL Configuration → Redirect URLs
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>

          {/* Step 2 */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Step 2 — Add these redirect URLs
            </p>
            <p className="text-xs text-muted-foreground">
              The wildcard covers all Replit dev preview URLs (which change on restarts). Add both:
            </p>
            <CopyLine value="https://*.replit.dev/**" />
            <CopyLine value="https://*.replit.app/**" />
            <p className="text-xs text-muted-foreground mt-1">
              Or add just the specific current URL (only works until the Repl restarts):
            </p>
            <CopyLine value={currentUrl} />
          </div>

          {/* Step 3 */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Step 3 — Set the Site URL
            </p>
            <p className="text-xs text-muted-foreground">
              Also set "Site URL" to your production domain (the <code className="bg-muted px-1 rounded text-[11px]">.replit.app</code> URL from your deployment).
            </p>
          </div>

          <div className="pt-1 border-t border-border">
            <p className="text-xs text-muted-foreground">
              <strong>Important:</strong> Add to "Redirect URLs", not just "Site URL". After saving, try signing in again.
            </p>
          </div>
        </div>

        <button
          onClick={() => setLocation("/")}
          className="text-xs text-primary hover:underline"
        >
          Back to sign in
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
