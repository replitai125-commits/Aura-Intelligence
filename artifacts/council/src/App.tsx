import { useEffect, useRef } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";
import { useAuth, AuthContext, createAuthState } from "@/hooks/use-auth";
import { CreditsContext, createCreditsState } from "@/hooks/use-credits";
import { CreditsGateModal } from "@/components/council/CreditsGateModal";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";
import { initAnalytics, resetAnalytics, track } from "@/lib/analytics";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import History from "@/pages/History";
import Session from "@/pages/Session";
import Settings from "@/pages/Settings";
import Pricing from "@/pages/Pricing";
import BillingSuccess from "@/pages/BillingSuccess";
import Admin from "@/pages/Admin";
import Login from "@/pages/Login";
import AuthCallback from "@/pages/AuthCallback";
import { Hexagon } from "lucide-react";

// Wire the Supabase access token into every API request so the server
// can identify the user and scope data correctly.
setAuthTokenGetter(async () => {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
    },
  },
});

function ThemeProvider({ children }: { children: React.ReactNode }) {
  useTheme();
  return <>{children}</>;
}

function AuthProvider({ children }: { children: React.ReactNode }) {
  const auth = createAuthState();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

/** Manages query cache + analytics across auth state transitions. */
function QueryCacheClearer() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (loading) return;

    const prevId = prevUserIdRef.current;
    const nextId = user?.id ?? null;

    if (prevId === undefined) {
      // First resolved state — init analytics, record user
      prevUserIdRef.current = nextId ?? "";
      if (nextId) initAnalytics(nextId, user?.email);
      return;
    }

    const prevResolved = prevId || null;

    if (!nextId && prevResolved) {
      qc.clear();
      resetAnalytics();
    } else if (nextId && prevResolved && nextId !== prevResolved) {
      qc.clear();
      initAnalytics(nextId, user?.email);
    } else if (nextId && !prevResolved) {
      qc.clear();
      initAnalytics(nextId, user?.email);
      track.loginCompleted();
    }

    prevUserIdRef.current = nextId ?? "";
  }, [user?.id, loading, qc]);

  return null;
}

function CreditsProvider({ children }: { children: React.ReactNode }) {
  const credits = createCreditsState();
  return (
    <CreditsContext.Provider value={credits}>
      {children}
      <CreditsGateModal />
    </CreditsContext.Provider>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex items-center gap-3 text-muted-foreground">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 animate-pulse">
          <Hexagon className="h-4 w-4 text-primary" />
        </div>
        <span className="text-sm font-medium">Loading…</span>
      </div>
    </div>
  );
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Login />;
  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      {/* Public — OAuth callback must be outside AuthGuard */}
      <Route path="/auth/callback" component={AuthCallback} />

      {/* Protected */}
      <Route>
        <AuthGuard>
          <CreditsProvider>
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/history" component={History} />
              <Route path="/settings" component={Settings} />
              <Route path="/pricing" component={Pricing} />
              <Route path="/billing/success" component={BillingSuccess} />
              <Route path="/admin" component={Admin} />
              <Route path="/session/:id" component={Session} />
              <Route component={NotFound} />
            </Switch>
          </CreditsProvider>
        </AuthGuard>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider>
          <AuthProvider>
            <QueryCacheClearer />
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
            </WouterRouter>
            <Toaster position="top-center" richColors />
          </AuthProvider>
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
