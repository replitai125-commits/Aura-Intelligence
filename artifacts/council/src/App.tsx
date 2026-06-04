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
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import History from "@/pages/History";
import Session from "@/pages/Session";
import Settings from "@/pages/Settings";
import Pricing from "@/pages/Pricing";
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

/** Manages query cache across auth state transitions:
 *  - Clears entirely on logout (user → null)
 *  - Invalidates all queries when a new user signs in so stale data never leaks between accounts */
function QueryCacheClearer() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const prevId = prevUserIdRef.current;
    const nextId = user?.id ?? null;

    if (!nextId) {
      // Logged out — wipe everything
      qc.clear();
    } else if (prevId && prevId !== nextId) {
      // Switched accounts — wipe and refetch fresh
      qc.clear();
    } else if (!prevId && nextId) {
      // Freshly logged in — invalidate to force a refetch with the new token
      qc.invalidateQueries();
    }

    prevUserIdRef.current = nextId;
  }, [user?.id, qc]);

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
