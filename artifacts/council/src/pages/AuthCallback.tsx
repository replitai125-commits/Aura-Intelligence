import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Hexagon, AlertCircle } from "lucide-react";

export default function AuthCallback() {
  const ran = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const base = import.meta.env.BASE_URL || "/";

    async function handleCallback() {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const errorParam = params.get("error");
      const errorDesc = params.get("error_description");

      // Supabase returned an OAuth error (e.g. user denied access)
      if (errorParam) {
        setErrorMsg(errorDesc ?? errorParam);
        return;
      }

      if (code) {
        // Manually exchange the PKCE code for a session.
        // detectSessionInUrl is disabled on the client so Supabase won't race
        // us to consume this one-time code.
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          console.error("OAuth code exchange failed:", error.message);
          setErrorMsg(`Sign-in failed: ${error.message}`);
          return;
        }
        // Exchange succeeded — session is now in storage
        window.location.replace(base);
        return;
      }

      // No code and no error — check if a session is already set
      // (can happen if the hash fragment was processed externally)
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        window.location.replace(base);
        return;
      }

      setErrorMsg("No sign-in code received. Please try again.");
    }

    handleCallback();
  }, []);

  const base = import.meta.env.BASE_URL || "/";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center font-sans">
      {errorMsg ? (
        <div className="flex flex-col items-center gap-3 text-center px-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-destructive/10 border border-destructive/20">
            <AlertCircle className="h-5 w-5 text-destructive" />
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">{errorMsg}</p>
          <a
            href={base}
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
