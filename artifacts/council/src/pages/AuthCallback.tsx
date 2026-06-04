import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { Hexagon, AlertCircle } from "lucide-react";

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const ran = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const code = new URLSearchParams(window.location.search).get("code");

    if (!code) {
      // No code in URL — probably navigated here directly; go home
      setLocation("/");
      return;
    }

    supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) {
        console.error("[AuthCallback] exchangeCodeForSession failed:", error.message);
        setErrorMsg(error.message);
        setTimeout(() => setLocation("/"), 3000);
      } else {
        // Session stored successfully — navigate without a full page reload
        setLocation("/");
      }
    });
  }, [setLocation]);

  if (errorMsg) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3 font-sans text-center px-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <p className="text-sm font-medium text-foreground">Sign-in failed</p>
        <p className="text-xs text-muted-foreground max-w-xs">{errorMsg}</p>
        <p className="text-xs text-muted-foreground">Redirecting to login in 3 seconds…</p>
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
