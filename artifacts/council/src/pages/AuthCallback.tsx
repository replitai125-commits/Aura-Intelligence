import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Hexagon, AlertCircle } from "lucide-react";

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  // Redirect as soon as Supabase sets the user (via detectSessionInUrl auto-exchange)
  useEffect(() => {
    if (user) setLocation("/");
  }, [user, setLocation]);

  // Fallback: if no user after 8 seconds, something went wrong
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, []);

  if (timedOut && !user) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 font-sans text-center px-6">
        <AlertCircle className="h-9 w-9 text-destructive" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">Sign-in failed</p>
          <p className="text-xs text-muted-foreground max-w-sm">
            Supabase rejected the OAuth code. Make sure this exact URL is in your Supabase
            project → Authentication → URL Configuration → Redirect URLs:
          </p>
        </div>
        <code className="text-xs bg-muted border border-border rounded-md px-3 py-2 text-foreground break-all">
          {window.location.origin}/auth/callback
        </code>
        <button
          onClick={() => setLocation("/")}
          className="text-xs text-primary hover:underline mt-1"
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
