import { createClient } from "@supabase/supabase-js";

// OAuth must always return to the published GitHub Pages app, never a local or preview origin.
export const STUDENT_AUTH_REDIRECT_URL = "https://mayendzeke.github.io/planner/";

// These values are injected by the GitHub Pages build. Trim whitespace so a
// copied repository variable cannot silently invalidate the API key.
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && publishableKey);
export const supabase = isSupabaseConfigured
  ? createClient(url!, publishableKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
