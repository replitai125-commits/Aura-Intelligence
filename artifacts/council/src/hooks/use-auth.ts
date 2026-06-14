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
    // `resolved` tracks whether loading has been cleared so we only
    // do it once and the timeout doesn't re-trigger it afterwards.
    let resolved = false;

    const resolve = (s: Session | null) => {
      resolved = true;
      setSession(s);
      setUser(s?.user ?? null);
      setLoading(false);
    };

    // Safety net: if neither getSession nor onAuthStateChange fires within
    // 8 s (e.g. Supabase is slow or a network error is swallowed), unblock
    // the UI so the user never gets permanently stuck on the loading screen.
    const timeout = setTimeout(() => {
      if (!resolved) setLoading(false);
    }, 8000);

    // Fast path: resolve immediately from the cached/stored session.
    supabase.auth.getSession()
      .then(({ data }) => resolve(data.session ?? null))
      .catch(() => resolve(null)); // network failure → treat as logged out

    // Keep in sync with subsequent auth changes (login, logout, token refresh).
    const { data: listener } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      // Provision new users BEFORE resolving auth state so the credits row
      // exists by the time downstream hooks fire. Errors here are non-fatal —
      // a failed provision must NOT leave the user stuck on the loading screen.
      if (event === "SIGNED_IN" && newSession?.user) {
        try {
          await provisionNewUser(newSession.user);
        } catch {
          // intentionally swallowed — provisioning will be retried on next sign-in
        }
      }
      resolve(newSession ?? null);
    });

    return () => {
      clearTimeout(timeout);
      listener.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    // Clear state immediately so the UI transitions to the login screen right away.
    // Don't wait for onAuthStateChange — it may be delayed or skipped (e.g. expired token).
    setUser(null);
    setSession(null);
    try {
      await supabase.auth.signOut();
    } catch {
      // Best-effort — local state already cleared, user is effectively signed out.
    }
  }, []);

  return { user, session, loading, signOut };
}
