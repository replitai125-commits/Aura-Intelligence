import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

async function provisionNewUser(user: User) {
  const { data: existing } = await supabase
    .from("user_profiles")
    .select("id")
    .eq("id", user.id)
    .single();

  if (existing) return;

  await supabase.from("user_profiles").insert({
    id: user.id,
    email: user.email ?? null,
    full_name: (user.user_metadata?.full_name as string) ?? null,
    avatar_url: (user.user_metadata?.avatar_url as string) ?? null,
    created_at: new Date().toISOString(),
  });

  await supabase.from("user_credits").insert({
    user_id: user.id,
    credits_remaining: 5,
    credits_used: 0,
    plan_type: "free",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  await supabase.from("credit_transactions").insert({
    user_id: user.id,
    action_type: "signup_bonus",
    credits_changed: 5,
    description: "Welcome bonus — 5 free credits",
    created_at: new Date().toISOString(),
  });
}

export function createAuthState() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
      // For new sign-ins, provision the user BEFORE updating auth state so that
      // the credits row exists by the time fetchCredits() fires.
      if ((event === "SIGNED_IN") && session?.user) {
        await provisionNewUser(session.user);
      }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    // scope: 'local' clears local storage even if the server call fails (e.g. expired token)
    await supabase.auth.signOut({ scope: "local" });
  }, []);

  return { user, session, loading, signOut };
}
