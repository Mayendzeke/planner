import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function getNamedKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable);
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    const value = parsed?.default;
    return typeof value === "string" && value.length > 0 ? value : undefined;
  } catch { return undefined; }
}
function getPublishableKey(): string {
  return getNamedKey("SUPABASE_PUBLISHABLE_KEYS") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}
function getSecretKey(): string {
  return getNamedKey("SUPABASE_SECRET_KEYS") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const TERMS_VERSION = "2026-12-28-v10";
const allowedOrigin = Deno.env.get("APP_ORIGIN") ?? "https://mayendzeke.github.io";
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
async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}
function localToday(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Mbabane", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}
function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > localToday()) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function ageOnLocalDate(value: string): number {
  const [year, month, day] = value.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = localToday().split("-").map(Number);
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) age--;
  return age;
}
function createStudentId(): string {
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return "STU-" + Array.from(bytes, byte => alphabet[byte % alphabet.length]).join("");
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (!allowedOrigin || request.headers.get("Origin") !== allowedOrigin) {
    return json(403, { error: "This application origin is not allowed." });
  }

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = getPublishableKey();
  const serviceKey = getSecretKey();
  const ratePepper = Deno.env.get("AUTH_RATE_LIMIT_PEPPER") ?? serviceKey;
  if (!url || !anonKey || !serviceKey || !ratePepper) {
    return json(500, { error: "Google registration service configuration is incomplete." });
  }

  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return json(401, { error: "Your Google sign-in session is required." });

  const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  const user = authData.user;
  if (authError || !user || !user.email || !user.email_confirmed_at) {
    return json(401, { error: "A verified Google account is required. Sign in again with Google." });
  }
  if (!user.identities?.some(identity => identity.provider === "google")) {
    return json(403, { error: "This registration flow is only available to a verified Google identity." });
  }

  let body: {
    fullName?: string; preferredName?: string; dateOfBirth?: string; sex?: string; country?: string;
    termsAccepted?: boolean; termsVersion?: string; acceptedByName?: string; acceptanceRole?: string;
  };
  try { body = await request.json(); }
  catch { return json(400, { error: "Invalid registration request." }); }

  const fullName = String(body.fullName ?? "").trim().replace(/\s+/g, " ");
  const preferredName = String(body.preferredName ?? "").trim().replace(/\s+/g, " ");
  const dateOfBirth = String(body.dateOfBirth ?? "");
  const sex = String(body.sex ?? "");
  const country = String(body.country ?? "").trim().replace(/\s+/g, " ");
  const acceptedByName = String(body.acceptedByName ?? "").trim().replace(/\s+/g, " ");
  const acceptanceRole = String(body.acceptanceRole ?? "");

  if (fullName.length < 2 || fullName.length > 120) return json(400, { error: "Enter your full legal name." });
  if (preferredName.length < 1 || preferredName.length > 80) return json(400, { error: "Choose the name you would like StudySpace to call you." });
  if (!validDate(dateOfBirth)) return json(400, { error: "Enter a valid date of birth." });
  if (sex !== "male" && sex !== "female") return json(400, { error: "Select Male or Female to complete registration." });
  if (country.length < 2 || country.length > 80) return json(400, { error: "Enter your country." });

  const learnerAge = ageOnLocalDate(dateOfBirth);
  if (learnerAge < 9) return json(400, { error: "StudySpace registration is not available for children under 9 years old." });
  const isAdult = learnerAge >= 18;
  if (isAdult) {
    if (body.termsAccepted !== true || body.termsVersion !== TERMS_VERSION
      || acceptedByName !== fullName || acceptanceRole !== "adult_learner") {
      return json(400, { error: "The adult learner must read and personally accept the current StudySpace Terms and Conditions in their full legal name." });
    }
  } else if (body.termsAccepted === true || acceptedByName || acceptanceRole) {
    return json(400, { error: "A learner under 18 cannot accept the terms. Guardian verification is required." });
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("id,role,student_id,account_status")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return json(503, { error: "Your StudySpace learner profile could not be checked. Try again shortly." });
  if (!profile || profile.role !== "learner" || profile.account_status !== "pending" || profile.student_id) {
    return json(409, { error: "This Google account is not eligible for first-time registration. If you already have a StudySpace Student ID, sign in with it and link Google from Settings." });
  }

  const source = request.headers.get("cf-connecting-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const sourceHash = await digest(ratePepper + ":" + source);
  const identifierHash = await digest(ratePepper + ":google-enrol:" + source + ":" + crypto.randomUUID());
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { count, error: rateError } = await admin.from("student_auth_attempts")
    .select("id", { count: "exact", head: true })
    .eq("source_hash", sourceHash)
    .eq("action", "enrol")
    .gte("attempted_at", since);
  if (rateError) return json(503, { error: "Registration protection is temporarily unavailable." });
  if ((count ?? 0) >= 12) return json(429, { error: "Too many registration attempts. Wait 15 minutes and try again." });

  const recordAttempt = async (successful: boolean) => {
    const { error } = await admin.from("student_auth_attempts").insert({
      identifier_hash: identifierHash, source_hash: sourceHash, action: "enrol", was_successful: successful,
    });
    if (error) console.error("Could not record Google registration attempt:", error.message);
  };

  const { data: capacityAvailable, error: capacityError } = await admin.rpc("studyspace_enrolment_capacity_available");
  if (capacityError) {
    await recordAttempt(false);
    return json(503, { error: "StudySpace enrolment capacity could not be verified. Try again shortly." });
  }
  if (capacityAvailable !== true) {
    await recordAttempt(false);
    return json(409, { error: "StudySpace has reached its current enrolment limit. Existing learners can continue using their accounts." });
  }

  const { error: countryError } = await admin.from("profiles").update({ country })
    .eq("id", user.id).eq("role", "learner").eq("account_status", "pending").is("student_id", null);
  if (countryError) {
    await recordAttempt(false);
    return json(503, { error: "Your country could not be saved. No StudySpace account was activated; please retry." });
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const studentId = createStudentId();
    const { data: completed, error: completionError } = await admin.rpc("complete_public_studyspace_enrolment", {
      p_learner_id: user.id,
      p_student_id: studentId,
      p_full_name: fullName,
      p_preferred_name: preferredName,
      p_date_of_birth: dateOfBirth,
      p_sex: sex,
      p_accepted_by_name: isAdult ? acceptedByName : null,
      p_acceptance_role: isAdult ? "adult_learner" : null,
    });

    if (!completionError && completed === "capacity_reached") {
      await recordAttempt(false);
      return json(409, { error: "StudySpace has reached its current enrolment limit. Existing learners can continue using their accounts." });
    }
    if (completionError && /already in use/i.test(completionError.message) && attempt < 4) continue;
    if (completionError || !["active", "pending_guardian_verification"].includes(String(completed))) {
      await recordAttempt(false);
      console.error("Google registration completion failed:", completionError?.message ?? String(completed));
      return json(500, { error: "Your StudySpace account could not be completed. No active learner access was granted; please try again." });
    }

    await recordAttempt(true);
    if (completed === "pending_guardian_verification") {
      return json(200, {
        success: true, studentId, accountStatus: "pending_guardian_verification",
        message: "Your registration details have been saved. Your account remains locked until a parent or legal guardian completes verification.",
      });
    }
    return json(200, {
      success: true, studentId, accountStatus: "active", trialHours: 720,
      message: "Your StudySpace account is ready. Your 30-day free trial has started.",
    });
  }

  await recordAttempt(false);
  return json(503, { error: "A Student ID could not be generated. Please retry registration." });
});
