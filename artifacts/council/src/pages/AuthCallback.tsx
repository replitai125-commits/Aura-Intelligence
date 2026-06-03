import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { supabase } from "@/lib/supabase";
import { Hexagon } from "lucide-react";

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const code = new URLSearchParams(window.location.search).get("code");
    const base = import.meta.env.BASE_URL || "/";

    if (code) {
      supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error }) => {
          if (error) console.error("OAuth callback error:", error.message);
          // Hard redirect so the page reloads with the session fully in storage
          window.location.replace(base);
        });
    } else {
      // No code — session may already be set via hash fragment (implicit flow)
      window.location.replace(base);
    }
  }, [setLocation]);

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
