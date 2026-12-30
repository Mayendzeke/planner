import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, CloudOff, Users } from "lucide-react";
import type { StudentProfile } from "../components/StudentOnboarding";
import { BANDS, bandFromProfile, dailySeed } from "./engine";
import { GAMES, gameByKey } from "./registry";
import GameShell from "./GameShell";
import type { AgeBand } from "./types";
import { trackGameEvent } from "./analytics";
import { isGameFeatureEnabled } from "./featureFlags";
import { getPracticeHistory } from "./practiceHistory";
import { supabase } from "../lib/supabase";
import VerifiedGameShell from "./VerifiedGameShell";
import { VERIFIED_GAME_KEY_BY_LOCAL } from "./verifiedGameKeys";
import "./games.css";

function scoredCount(availability: Record<string, boolean>) { return Object.values(availability).filter(Boolean).length; }

function ageOnEswatiniDate(dateOfBirth?: string): number | null {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const born = new Date(Date.UTC(year, month - 1, day));
  if (born.getUTCFullYear() !== year || born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return null;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Mbabane", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value || 0);
  let age = part("year") - year;
  if (part("month") < month || (part("month") === month && part("day") < day)) age--;
  return age >= 0 ? age : null;
}

const BAND_LABEL: Record<AgeBand, string> = { junior: "Junior (under 11)", middle: "Middle (11 to 14)", senior: "Senior (15 and over)" };

export default function GamesHub({ profile, ownerId }: { profile: Partial<StudentProfile> | null; ownerId: string | null }) {
  const autoBand = useMemo(() => bandFromProfile(profile), [profile]);
  const [band, setBand] = useState<AgeBand>(autoBand);
  const [active, setActive] = useState<{ key: string; seed?: number; mode: "practice" | "verified" } | null>(null);
  const [verifiedAvailability, setVerifiedAvailability] = useState<Record<string, boolean>>({});
  const [availabilityStatus, setAvailabilityStatus] = useState<"loading" | "ready" | "error">("loading");
  const [availabilityError, setAvailabilityError] = useState("");
  const [availabilityRetry, setAvailabilityRetry] = useState(0);
  const [practiceCount, setPracticeCount] = useState(0);
  const profileAge = useMemo(() => ageOnEswatiniDate(profile?.dateOfBirth), [profile?.dateOfBirth]);
  const belowMinimumAge = profileAge !== null && profileAge < 9;

  useEffect(() => setBand(autoBand), [autoBand]);
  useEffect(() => { void getPracticeHistory().then(records => setPracticeCount(records.length)).catch(() => setPracticeCount(0)); }, []);
  useEffect(() => {
    let activeRequest = true;
    const loadAvailability = async () => {
      if (!ownerId || !supabase) {
        if (activeRequest) {
          setVerifiedAvailability({});
          setAvailabilityStatus("error");
          setAvailabilityError("Sign in while connected to verify which games are approved for your account.");
        }
        return;
      }
      if (activeRequest) {
        setAvailabilityStatus("loading");
        setAvailabilityError("");
      }
      try {
        const { data, error } = await supabase.rpc("get_studyspace_game_catalog_with_availability");
        if (error) throw error;
        if (!Array.isArray(data) || data.length === 0) throw new Error("The server returned an empty game catalogue.");
        const rows = data as Array<{ game_key: string; has_approved_content: boolean }>;
        const byServerKey = new Map(rows.map(row => [row.game_key, row.has_approved_content === true]));
        const next: Record<string, boolean> = {};
        for (const [localKey, serverKey] of Object.entries(VERIFIED_GAME_KEY_BY_LOCAL)) if (serverKey) next[localKey] = byServerKey.get(serverKey) === true;
        if (activeRequest) {
          setVerifiedAvailability(next);
          setAvailabilityStatus("ready");
          setAvailabilityError("");
        }
      } catch (reason) {
        console.warn("StudySpace could not verify game availability.", reason);
        if (activeRequest) {
          setVerifiedAvailability({});
          setAvailabilityStatus("error");
          setAvailabilityError("We could not verify game availability. No game is marked as XP-enabled until the server check succeeds.");
        }
      }
    };
    void loadAvailability();
    window.addEventListener("focus", loadAvailability);
    window.addEventListener("online", loadAvailability);
    return () => {
      activeRequest = false;
      window.removeEventListener("focus", loadAvailability);
      window.removeEventListener("online", loadAvailability);
    };
  }, [ownerId, availabilityRetry]);
  const meta = active ? gameByKey(active.key) : undefined;
  if (!isGameFeatureEnabled("practice")) return <div className="gm-hub glass-panel"><p>Games are temporarily unavailable. Please try again later.</p></div>;
  if (active && meta) {
    const exit = () => { setActive(null); void getPracticeHistory().then(records => setPracticeCount(records.length)).catch(() => {}); };
    if (active.mode === "verified") return <VerifiedGameShell meta={meta} ownerId={ownerId} onExit={exit} />;
    return <GameShell meta={meta} band={band} seed={active.seed} onExit={exit} />;
  }

  const scored = GAMES.filter((g) => g.scored);
  const party = GAMES.filter((g) => !g.scored);
  return (
    <div className="gm-hub" aria-label="Practice games and educational challenges">
      <div className="gm-toolbar glass-panel">
        <label className="gm-band">
          <span>Difficulty</span>
          <select value={band} onChange={(e) => setBand(e.target.value as AgeBand)}>
            {BANDS.map((b) => <option key={b} value={b}>{BAND_LABEL[b]}{b === autoBand ? " (recommended)" : ""}</option>)}
          </select>
        </label>
        <button type="button" className="primary-button" onClick={() => { trackGameEvent("game_opened", "target24"); setActive({ key: "target24", seed: dailySeed(), mode: "practice" }); }}>
          <CalendarCheck size={15} /> Daily practice challenge
        </button>
        <p className="gm-muted gm-offline"><CloudOff size={14} aria-hidden="true" /> All 14 practice games work offline. Verified challenges award XP only after server checking.</p>
        <p className="gm-muted">{practiceCount} practice round{practiceCount === 1 ? "" : "s"} saved on this device.</p>
        {availabilityStatus === "loading" && <p className="gm-muted" role="status">Checking the approved game catalogue with Study Space…</p>}
        {availabilityStatus === "error" && <p className="gm-muted" role="status">{availabilityError} <button type="button" className="secondary-button" onClick={() => setAvailabilityRetry(value => value + 1)}>Retry check</button></p>}
        {availabilityStatus === "ready" && belowMinimumAge && <p className="gm-muted" role="status">Educational game challenges start at age 9. You can still use the offline practice activities where your account permits; verified XP rounds require an eligible learner profile.</p>}
        {availabilityStatus === "ready" && !belowMinimumAge && (typeof navigator !== "undefined" && !navigator.onLine ? <p className="gm-muted" role="status">Offline mode · local practice is available. Verified XP rounds need an internet connection and will return when you reconnect.</p> : <p className="gm-muted" role="status">{scoredCount(verifiedAvailability)} of 12 educational games have approved, server-verified question banks. The minimum player age is 9; there is no upper-age limit, so adult learners can play too. Choose the difficulty band that suits you.</p>)}
      </div>

      <h2 className="gm-section">Educational games</h2>
      <div className="gm-grid">
        {scored.map((g) => {
          const Icon = g.icon;
          const hasVerified = typeof navigator !== "undefined" && navigator.onLine && availabilityStatus === "ready" && isGameFeatureEnabled("verified") && verifiedAvailability[g.key] === true && Boolean(ownerId);
          return (
            <article key={g.key} className="gm-card glass-panel">
              <button type="button" className="gm-card-open" onClick={() => { if (hasVerified) trackGameEvent("verified_game_opened", g.key); else trackGameEvent("game_opened", g.key); setActive({ key: g.key, mode: hasVerified ? "verified" : "practice" }); }} aria-label={`${g.title}. ${g.tagline}. ${hasVerified ? "Open published verified game and earn XP." : "Open offline practice."}`}>
                <span className={`gm-icon gm-icon-${g.key}`}><Icon size={20} aria-hidden="true" /></span>
                <strong>{g.title}</strong>
                <span className="gm-muted">{g.tagline}</span>
                <span className="gm-tags">{g.subjects.map((s) => <em key={s}>{s}</em>)}<em>{hasVerified ? "Published · XP enabled" : "Practice · No XP yet"}</em></span>
              </button>
              {hasVerified && <button type="button" className="gm-verified-button" onClick={() => { trackGameEvent("game_opened", g.key); setActive({ key: g.key, mode: "practice" }); }}><CloudOff size={14}/> Offline practice</button>}
            </article>
          );
        })}
      </div>

      <h2 className="gm-section"><Users size={15} aria-hidden="true" /> Party games (pass the device around)</h2>
      <div className="gm-grid">
        {party.map((g) => {
          const Icon = g.icon;
          return (
            <button key={g.key} type="button" className="gm-card glass-panel" onClick={() => { trackGameEvent("game_opened", g.key); setActive({ key: g.key, mode: "practice" }); }} aria-label={`${g.title}. ${g.tagline}`}>
              <span className={`gm-icon gm-icon-${g.key}`}><Icon size={20} aria-hidden="true" /></span>
              <strong>{g.title}</strong>
              <span className="gm-muted">{g.tagline}</span>
              <span className="gm-tags"><em>No XP</em></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
