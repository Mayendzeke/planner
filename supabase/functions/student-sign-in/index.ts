import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function getNamedKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    const value = parsed?.default;
    return typeof value === "string" && value.length > 0 ? value : undefined;
  } catch {
    return undefined;
  }
}
function getPublishableKey(): string {
  return getNamedKey("SUPABASE_PUBLISHABLE_KEYS") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}
function getSecretKey(): string {
  return getNamedKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const allowedOrigin = Deno.env.get("APP_ORIGIN");
const headers = {
  "Access-Control-Allow-Origin": allowedOrigin ?? "null",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "Vary": "Origin",
};
function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers });
}
async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

const STUDENT_ID_PATTERN = /^STU-[A-Z0-9]{8}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  const origin = request.headers.get("Origin");
  if (!allowedOrigin || !origin || origin !== allowedOrigin) return json(403, { error: "This application origin is not allowed." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = getPublishableKey();
  const serviceKey = getSecretKey();
  const ratePepper = Deno.env.get("AUTH_RATE_LIMIT_PEPPER");
  if (!url || !anonKey || !serviceKey || !ratePepper) {
    return json(500, { error: "Student sign-in service configuration is incomplete." });
  }

  let body: { identifier?: unknown; studentId?: unknown; password?: unknown };
  try { body = await request.json(); }
  catch { return json(400, { error: "Invalid request body." }); }

  // Keep the original Student ID contract working for older app versions.
  const rawIdentifier = String(body.identifier ?? body.studentId ?? "").trim();
  const isStudentId = STUDENT_ID_PATTERN.test(rawIdentifier.toUpperCase());
  const normalizedIdentifier = isStudentId ? rawIdentifier.toUpperCase() : rawIdentifier.toLowerCase();
  const isEmail = !isStudentId && rawIdentifier.length <= 254 && EMAIL_PATTERN.test(rawIdentifier);
  const password = typeof body.password === "string" ? body.password : "";
  if ((!isStudentId && !isEmail) || !password || password.length > 128) {
    return json(400, { error: "Student ID or linked Google email, or password, is incorrect." });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const source = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const identifierHash = await digest(ratePepper + ":" + normalizedIdentifier);
  const sourceHash = await digest(ratePepper + ":" + source);
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const [byIdentifier, bySource] = await Promise.all([
    admin.from("student_auth_attempts").select("id", { count: "exact", head: true })
      .eq("identifier_hash", identifierHash).eq("action", "signin").gte("attempted_at", since),
    admin.from("student_auth_attempts").select("id", { count: "exact", head: true })
      .eq("source_hash", sourceHash).eq("action", "signin").gte("attempted_at", since),
  ]);
  if (byIdentifier.error || bySource.error) return json(503, { error: "Sign-in protection is temporarily unavailable." });
  if ((byIdentifier.count ?? 0) >= 8 || (bySource.count ?? 0) >= 20) {
    return json(429, { error: "Too many sign-in attempts. Wait 15 minutes and try again." });
  }

  let profile: { id: string; role: string; account_status: string } | null = null;
  let authEmail = "";

  if (isStudentId) {
    const studentId = normalizedIdentifier;
    const { data, error: profileError } = await admin.from("profiles")
      .select("id,role,account_status")
      .eq("student_id", studentId)
      .maybeSingle();
    if (profileError) return json(503, { error: "Your StudySpace account could not be checked. Try again." });
    profile = data;
    authEmail = studentId.toLowerCase() + "@students.studyspace.invalid";
  } else {
    // This server-only resolver matches verified Google identities, not arbitrary
    // profile/contact emails. It returns the Auth email for that same learner ID.
    const { data: matches, error: identityError } = await admin.rpc(
      "resolve_student_auth_email_by_google_identity",
      { p_email: normalizedIdentifier },
    );
    if (identityError) {
      console.error("[student-sign-in] Google identity lookup failed:", identityError.message);
      return json(503, { error: "Google email sign-in is temporarily unavailable. Try your Student ID or retry shortly." });
    }
    const rows = Array.isArray(matches) ? matches : matches ? [matches] : [];
    const match = rows.length === 1 ? rows[0] : null;
    if (match && typeof match.auth_user_id === "string" && typeof match.auth_email === "string") {
      const { data, error: profileError } = await admin.from("profiles")
        .select("id,role,account_status")
        .eq("id", match.auth_user_id)
        .maybeSingle();
      if (profileError) return json(503, { error: "Your StudySpace account could not be checked. Try again." });
      profile = data;
      authEmail = match.auth_email;
    }
  }

  // Do not reveal whether an email is linked or an account exists. Only
  // active learners and guardian-pending learners proceed to password checks.
  if (!profile || profile.role !== "learner"
    || !["active", "pending_guardian_verification"].includes(profile.account_status)
    || !authEmail) {
    await admin.from("student_auth_attempts").insert({
      identifier_hash: identifierHash, source_hash: sourceHash, action: "signin", was_successful: false,
    });
    return json(401, { error: "Student ID or linked Google email, or password, is incorrect." });
  }

  const auth = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await auth.auth.signInWithPassword({ email: authEmail, password });
  if (error || !data.session || data.user.id !== profile.id) {
    await admin.from("student_auth_attempts").insert({
      identifier_hash: identifierHash, source_hash: sourceHash, action: "signin", was_successful: false,
    });
    return json(401, { error: "Student ID or linked Google email, or password, is incorrect." });
  }

  // Verify the password before revealing that a learner is pending guardian approval.
  if (profile.account_status === "pending_guardian_verification") {
    await admin.from("student_auth_attempts").insert({
      identifier_hash: identifierHash, source_hash: sourceHash, action: "signin", was_successful: false,
    });
    return json(403, {
      error: "Your account is registered but is still pending guardian verification. Send your guardian invitation link to your parent or legal guardian, or ask a StudySpace representative to record consent in person. You will be able to sign in after StudySpace approves the verification.",
      guardian_verification_pending: true,
    });
  }

  await admin.from("student_auth_attempts").insert({
    identifier_hash: identifierHash, source_hash: sourceHash, action: "signin", was_successful: true,
  });
  return json(200, {
    success: true,
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    expires_at: data.session.expires_at,
    token_type: data.session.token_type,
  });
});
