import "../auth-experience.css";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck, UserRound } from "lucide-react";
import { supabase } from "../lib/supabase";
import { withTimeout } from "../lib/withTimeout.js";
import TermsAndConditions, { TERMS_VERSION } from "./TermsAndConditions";
import DateOfBirthField from "./DateOfBirthField";
import CountrySelect from "./CountrySelect";

type RegistrationResult = {
  studentId: string;
  accountStatus: "active" | "pending_guardian_verification";
  trialHours?: number;
  message: string;
};

function ageOnEswatiniDate(dateOfBirth: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return null;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Mbabane", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (key: string) => Number(parts.find(item => item.type === key)?.value || 0);
  let age = part("year") - year;
  if (part("month") < month || (part("month") === month && part("day") < day)) age--;
  return age >= 0 ? age : null;
}

async function readableError(reason: unknown): Promise<string> {
  if (reason && typeof reason === "object" && "context" in reason) {
    const context = (reason as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json() as { error?: unknown; message?: unknown };
        if (typeof payload.error === "string") return payload.error;
        if (typeof payload.message === "string") return payload.message;
      } catch { /* Use the SDK message below. */ }
    }
  }
  return reason instanceof Error && reason.message ? reason.message : "Google registration could not be completed. Please try again.";
}

export default function GoogleRegistrationPage({ onComplete, onSignOut }: { onComplete: () => void; onSignOut: () => void }) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "">("");
  const [country, setCountry] = useState("Eswatini");
  const [accepted, setAccepted] = useState(false);
  const [acceptedByName, setAcceptedByName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RegistrationResult | null>(null);

  useEffect(() => {
    let active = true;
    const loadGoogleAccount = async () => {
      if (!supabase) return;
      try {
        const { data, error: userError } = await withTimeout(
          supabase.auth.getUser(),
          12000,
          "Google account verification timed out. Refresh and sign in again.",
        );
        if (!active) return;
        if (userError || !data.user) {
          setError("Your Google account could not be verified. Sign out and try Google sign-in again.");
          return;
        }
        const name = String(data.user.user_metadata?.full_name || data.user.user_metadata?.name || "").trim();
        setEmail(data.user.email || "");
        setFullName(name);
        setPreferredName(String(data.user.user_metadata?.preferred_name || name));
        setAcceptedByName(name);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Your Google account could not be verified. Sign in again.");
      }
    };
    void loadGoogleAccount();
    return () => { active = false; };
  }, []);

  const age = useMemo(() => ageOnEswatiniDate(dateOfBirth), [dateOfBirth]);
  const adultLearner = age !== null && age >= 18;
  const eligibleAge = age !== null && age >= 9;
  const validAdultConsent = !adultLearner || (accepted && acceptedByName.trim() === fullName.trim());

  useEffect(() => {
    if (!adultLearner) {
      setAccepted(false);
      setAcceptedByName("");
    } else {
      setAcceptedByName(fullName);
    }
  }, [adultLearner, fullName]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy || result) return;
    setError("");
    if (fullName.trim().length < 2 || fullName.trim().length > 120) { setError("Enter your full legal name."); return; }
    if (!preferredName.trim() || preferredName.trim().length > 80) { setError("Choose the name you would like StudySpace to call you."); return; }
    if (!eligibleAge) { setError(age !== null && age < 9 ? "StudySpace registration is not available for children under 9 years old." : "Enter a valid date of birth."); return; }
    if (sex !== "male" && sex !== "female") { setError("Select your sex to complete registration."); return; }
    if (country.trim().length < 2 || country.trim().length > 80) { setError("Enter your country."); return; }
    if (!validAdultConsent) { setError("Read and accept the current Terms & Conditions using your full legal name before continuing."); return; }

    setBusy(true);
    try {
      const { data: sessionData, error: sessionError } = await withTimeout(supabase.auth.getSession(), 12000, "Your Google sign-in session check timed out. Sign in again.");
      const session = sessionData.session;
      if (sessionError || !session?.access_token) throw new Error("Your Google sign-in session could not be verified. Sign in again.");
      const { data: userData, error: userError } = await withTimeout(supabase.auth.getUser(session.access_token), 12000, "Google account verification timed out. Please try again.");
      if (userError || !userData.user || userData.user.id !== session.user.id) throw new Error("Your Google account could not be verified. Sign in again.");
      if (!userData.user.email || !userData.user.email_confirmed_at) throw new Error("Google has not confirmed this email address. Use a verified Google account.");

      const { data, error: invokeError } = await withTimeout(supabase.functions.invoke("complete-google-student-registration", {
        body: {
          fullName: fullName.trim(),
          preferredName: preferredName.trim(),
          dateOfBirth,
          sex,
          country: country.trim(),
          termsAccepted: adultLearner ? accepted : false,
          termsVersion: adultLearner ? TERMS_VERSION : "",
          acceptedByName: adultLearner ? acceptedByName.trim() : "",
          acceptanceRole: adultLearner ? "adult_learner" : "",
        },
        headers: { Authorization: "Bearer " + session.access_token },
      }), 20000, "Google registration is taking longer than expected. Refresh before submitting again.");
      if (invokeError) throw invokeError;
      if (!data?.success || !data.studentId || !["active", "pending_guardian_verification"].includes(data.accountStatus)) {
        throw new Error(data?.error || "StudySpace could not finish your registration. Please try again.");
      }
      setResult({
        studentId: String(data.studentId),
        accountStatus: data.accountStatus,
        trialHours: Number(data.trialHours) || undefined,
        message: String(data.message || "Your registration has been saved."),
      });
    } catch (reason) {
      setError(await readableError(reason));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return <main className="terms-gate-shell"><section className="terms-gate-card google-registration-card">
      <div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>studyspace<span>.</span></strong></div>
      <div className="eyebrow"><CheckCircle2 size={14}/> GOOGLE REGISTRATION</div>
      <h1>{result.accountStatus === "active" ? "Your StudySpace account is ready." : "Guardian verification is required."}</h1>
      <p>{result.message}</p>
      <div className="google-registration-student-id"><span>YOUR STUDENT ID</span><strong>{result.studentId}</strong><small>Save this ID. It is your permanent StudySpace learner reference for support and account recovery.</small></div>
      {result.accountStatus === "active" ? <button type="button" className="primary-button terms-accept-button" onClick={onComplete}>Continue to academic setup <ArrowRight size={16}/></button> : <button type="button" className="secondary-button" onClick={onSignOut}>Sign out while your guardian completes verification</button>}
    </section></main>;
  }

  return <main className="terms-gate-shell"><section className="terms-gate-card google-registration-card">
    <div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>studyspace<span>.</span></strong></div>
    <div className="eyebrow"><UserRound size={14}/> COMPLETE YOUR GOOGLE REGISTRATION</div>
    <h1>Let’s set up your study space.</h1>
    <p>Your Google email is verified. Confirm the important account details below. Your Student ID will be generated automatically, then you can choose your education level, subjects and study preferences.</p>
    <div className="google-registration-email"><ShieldCheck size={16}/><div><strong>{email || "Google account"}</strong><span>Verified by Google · used for account contact and recovery</span></div></div>
    <form className="onboarding-fields" onSubmit={event => void submit(event)}>
      <label className="field-label">Full legal name<input required maxLength={120} autoComplete="name" value={fullName} onChange={event => { setFullName(event.target.value); setAccepted(false); setAcceptedByName(event.target.value); }} placeholder="Your full name"/></label>
      <label className="field-label">What should we call you?<input required maxLength={80} value={preferredName} onChange={event => setPreferredName(event.target.value)} placeholder="Your preferred name"/></label>
      <div className="form-grid">
        <div className="field-label"><DateOfBirthField label="Date of birth" value={dateOfBirth} onChange={setDateOfBirth} idPrefix="google-student-dob"/>{age !== null && <small>{age} years old</small>}</div>
        <label className="field-label">Sex<select required value={sex} onChange={event => setSex(event.target.value as "male" | "female" | "")}><option value="">Select</option><option value="female">Female</option><option value="male">Male</option></select></label>
      </div>
      <label className="field-label">Country<CountrySelect value={country} onChange={setCountry} id="google-registration-country"/></label>
      {age !== null && age < 9 && <p className="inline-message error-message" role="alert">StudySpace registration is not available for children under 9 years old.</p>}
      {age !== null && age < 18 && <div className="google-registration-guardian-note"><ShieldCheck size={17}/><p>A parent or legal guardian must approve your account. StudySpace will keep it locked until guardian verification is completed. You cannot accept the terms on your own.</p></div>}
      {adultLearner && <TermsAndConditions accepted={accepted} onAcceptedChange={setAccepted} acceptedByName={acceptedByName} onAcceptedByNameChange={setAcceptedByName} acceptanceRole="adult_learner" onAcceptanceRoleChange={() => undefined} adultLearnerOnly/>}
      {error && <p className="inline-message error-message" role="alert">{error}</p>}
      <button type="submit" className="primary-button terms-accept-button" disabled={busy || !eligibleAge || !validAdultConsent}>{busy ? "Creating your StudySpace account…" : "Create my StudySpace account"}</button>
    </form>
    <button type="button" className="secondary-button" onClick={onSignOut}>Cancel and sign out</button>
  </section></main>;
}
