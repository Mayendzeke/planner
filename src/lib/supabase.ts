import { createClient } from "@supabase/supabase-js";

// OAuth must always return to the published GitHub Pages app, never a local or preview origin.
export const STUDENT_AUTH_REDIRECT_URL = "https://mayendzeke.github.io/planner/";

type StudentOAuthLocation = { origin: string; pathname: string };

/**
 * Google OAuth must start and finish on the same browser origin so the
 * Supabase PKCE verifier remains available when the callback is processed.
 * The Student production app is hosted at a fixed GitHub Pages path.
 */
export function isStudentProductionAppLocation(location?: StudentOAuthLocation): boolean {
  const currentLocation = location ?? (typeof window === "undefined" ? undefined : window.location);
  if (!currentLocation) return false;
  const expected = new URL(STUDENT_AUTH_REDIRECT_URL);
  const expectedPath = expected.pathname.endsWith("/") ? expected.pathname : expected.pathname + "/";
  return currentLocation.origin === expected.origin
    && (currentLocation.pathname === expectedPath.slice(0, -1) || currentLocation.pathname.startsWith(expectedPath));
}

export function getStudentOAuthOriginError(location?: StudentOAuthLocation): string | null {
  if (isStudentProductionAppLocation(location)) return null;
  return "Google sign-in and account linking must be started from the published Study Space Student app: "
    + STUDENT_AUTH_REDIRECT_URL
    + " Local or preview addresses cannot complete the production sign-in flow.";
}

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
