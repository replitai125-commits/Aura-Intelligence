import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Disable auto URL detection — AuthCallback handles the code exchange
    // manually. Auto-detection races with the manual call and "uses up" the
    // one-time PKCE code before our callback page can process it, causing a
    // silent failure that drops the user back to the login page.
    detectSessionInUrl: false,
    persistSession: true,
    autoRefreshToken: true,
  },
});
