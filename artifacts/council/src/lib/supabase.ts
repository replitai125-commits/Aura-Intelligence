import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Let Supabase auto-process any ?code= or #access_token in the URL.
    // The redirectTo in signInWithOAuth points to the app root so Supabase
    // uses its own Site URL (always allowlisted) rather than a custom callback
    // path that may not be in the project's redirect allowlist.
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});
