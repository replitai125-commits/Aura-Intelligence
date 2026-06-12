import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CheckCircle, Zap, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useCredits } from "@/hooks/use-credits";

export default function BillingSuccess() {
  const [, setLocation] = useLocation();
  const { refreshCredits } = useCredits();
  const [syncing, setSyncing] = useState(true);

  useEffect(() => {
    async function syncAfterCheckout() {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          await fetch("/api/stripe/sync-credits", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          });
          await refreshCredits();
        }
      } catch {
        // non-fatal — subscription still works
      } finally {
        setSyncing(false);
      }
    }
    syncAfterCheckout();
  }, [refreshCredits]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="flex justify-center">
          <div className="w-20 h-20 rounded-full bg-success/10 border border-success/25 flex items-center justify-center">
            {syncing ? (
              <Loader2 className="h-10 w-10 text-success animate-spin" />
            ) : (
              <CheckCircle className="h-10 w-10 text-success" />
            )}
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight">
            {syncing ? "Activating your plan…" : "Welcome to Council Pro!"}
          </h1>
          <p className="text-muted-foreground">
            {syncing
              ? "Setting up your subscription, just a moment."
              : "Your subscription is active. You now have 100 councils per month, exports, decision memory, and advanced templates."}
          </p>
        </div>

        {!syncing && (
          <>
            <div className="grid grid-cols-2 gap-3 text-left">
              {[
                { icon: Zap, label: "100 councils/month", color: "text-primary" },
                { icon: Zap, label: "PDF exports", color: "text-primary" },
                { icon: Zap, label: "Decision Memory", color: "text-primary" },
                { icon: Zap, label: "Advanced templates", color: "text-primary" },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-2 p-3 rounded-lg border border-border bg-card text-sm text-foreground">
                  <CheckCircle className="h-4 w-4 text-success shrink-0" />
                  {label}
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => setLocation("/")} className="gap-2">
                Start a Council
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={() => setLocation("/settings")}>
                View Account
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
