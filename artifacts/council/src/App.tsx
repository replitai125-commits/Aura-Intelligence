import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useTheme } from "@/hooks/use-theme";
import { AuthContext, createAuthState, useAuth } from "@/hooks/use-auth";
import { CreditsContext, createCreditsState } from "@/hooks/use-credits";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { supabase } from "@/lib/supabase";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import History from "@/pages/History";
import Session from "@/pages/Session";
import Settings from "@/pages/Settings";
import Pricing from "@/pages/Pricing";
import BillingSuccess from "@/pages/BillingSuccess";
import Admin from "@/pages/Admin";
import AuthCallback from "@/pages/AuthCallback";
import { Hexagon } from "lucide-react";
import { CreditsGateModal } from "@/components/council/CreditsGateModal";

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

function Router() {
  const { loading } = useAuth();

  // When the URL hash contains OAuth tokens, Supabase is actively exchanging
  // them for a session. Show a loading screen instead of flashing the
  // unauthenticated home page while detectSessionInUrl does its work.
  // This handles the case where Supabase redirects to the root URL (/) with
  // #access_token=... rather than to the /auth/callback route.
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  const isOAuthRedirect =
    hash.includes("access_token=") ||
    hash.includes("error_description=") ||
    hash.includes("error=access_denied");

  if (loading && isOAuthRedirect) {
    return <LoadingScreen />;
  }

  return (
    <Switch>
      <Route path="/auth/callback" component={AuthCallback} />
      <Route path="/" component={Home} />
      <Route path="/history" component={History} />
      <Route path="/settings" component={Settings} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/billing/success" component={BillingSuccess} />
      <Route path="/admin" component={Admin} />
      <Route path="/session/:id" component={Session} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider>
          <AuthProvider>
            <CreditsProvider>
              <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                <Router />
              </WouterRouter>
              <Toaster position="top-center" richColors />
            </CreditsProvider>
          </AuthProvider>
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
