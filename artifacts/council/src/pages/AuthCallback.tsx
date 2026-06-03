import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Hexagon, AlertCircle } from "lucide-react";

export default function AuthCallback() {
  const ran = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const base = import.meta.env.BASE_URL || "/";

    // Supabase v2 with detectSessionInUrl:true automatically exchanges the
    // ?code= PKCE param on client init. We just wait for the SIGNED_IN event
    // it fires, then redirect. Calling exchangeCodeForSession() manually would
    // try to exchange an already-used code and fail.
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        window.location.replace(base);
      }
    });

    // Fallback: if Supabase fires no event within 6 s (e.g. no code, hash
    // already processed on a previous load), redirect anyway so the user
    // isn't stuck on the callback page.
    const timeout = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          window.location.replace(base);
        } else {
          setError("Sign-in did not complete. Please try again.");
        }
      });
    }, 6000);

    return () => {
      listener.subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center font-sans">
      {error ? (
        <div className="flex flex-col items-center gap-3 text-center px-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-5 w-5 text-destructive" />
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">{error}</p>
          <a
            href={import.meta.env.BASE_URL || "/"}
            className="text-sm text-primary hover:underline font-medium"
          >
            Back to sign in
          </a>
        </div>
      ) : (
        <div className="flex items-center gap-3 text-muted-foreground">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 animate-pulse">
            <Hexagon className="h-4 w-4 text-primary" />
          </div>
          <span className="text-sm font-medium">Signing you in…</span>
        </div>
      )}
    </div>
  );
}
