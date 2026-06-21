import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Hexagon } from "lucide-react";

export default function AuthCallback() {
  const [, setLocation] = useLocation();
  const { loading } = useAuth();

  useEffect(() => {
    // Redirect to home once auth state has settled — whether sign-in
    // succeeded or not. Waiting only for `user` caused the spinner to
    // hang forever when getSession() resolved null before the hash was parsed.
    if (!loading) {
      setLocation("/");
    }
  }, [loading, setLocation]);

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
