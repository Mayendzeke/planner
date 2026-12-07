import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, CloudOff, Sparkles } from "lucide-react";
import type { StudentProfile } from "../components/StudentOnboarding";
import { BANDS, bandFromProfile, dailySeed } from "./engine";
import { GAMES, gameByKey } from "./registry";
import GameShell from "./GameShell";
import type { AgeBand } from "./types";
import { trackGameEvent } from "./analytics";
import { isGameFeatureEnabled } from "./featureFlags";
import { getPracticeHistory } from "./practiceHistory";
import "./games.css";

const BAND_LABEL: Record<AgeBand, string> = { junior: "Junior (under 11)", middle: "Middle (11 to 14)", senior: "Senior (15 and over)" };

export default function GamesHub({ profile }: { profile: Partial<StudentProfile> | null }) {
  const autoBand = useMemo(() => bandFromProfile(profile), [profile]);
  const [band, setBand] = useState<AgeBand>(autoBand);
  const [active, setActive] = useState<{ key: string; seed?: number } | null>(null);
  const [practiceCount, setPracticeCount] = useState(0);

  useEffect(() => setBand(autoBand), [autoBand]);
  useEffect(() => { void getPracticeHistory().then(records => setPracticeCount(records.length)).catch(() => setPracticeCount(0)); }, []);
  const meta = active ? gameByKey(active.key) : undefined;
  if (!isGameFeatureEnabled("practice")) return <div className="gm-hub glass-panel"><p>Games are temporarily unavailable. Please try again later.</p></div>;
  if (active && meta) {
    return <GameShell meta={meta} band={band} seed={active.seed} onExit={() => { setActive(null); void getPracticeHistory().then(records => setPracticeCount(records.length)).catch(() => {}); }} />;
  }

  const scored = GAMES.filter((g) => g.scored);
  const party = GAMES.filter((g) => !g.scored);
  return (
    <div className="gm-hub">
      <div className="gm-toolbar glass-panel">
        <label className="gm-band">
          <span>Difficulty</span>
          <select value={band} onChange={(e) => setBand(e.target.value as AgeBand)}>
            {BANDS.map((b) => <option key={b} value={b}>{BAND_LABEL[b]}{b === autoBand ? " (recommended)" : ""}</option>)}
          </select>
        </label>
        <button type="button" className="primary-button" onClick={() => { trackGameEvent("game_opened", "target24"); setActive({ key: "target24", seed: dailySeed() }); }}>
          <CalendarCheck size={15} /> Daily practice challenge
        </button>
        <p className="gm-muted gm-offline"><CloudOff size={14} aria-hidden="true" /> All 14 games are available offline. Practice never awards XP.</p>
        <p className="gm-muted">{practiceCount} practice round{practiceCount === 1 ? "" : "s"} saved on this device.</p>
      </div>

      <h2 className="gm-section">Practice games</h2>
      <div className="gm-grid">
        {scored.map((g) => {
          const Icon = g.icon;
          return (
            <button key={g.key} type="button" className="gm-card glass-panel" onClick={() => { trackGameEvent("game_opened", g.key); setActive({ key: g.key }); }} aria-label={`${g.title}. ${g.tagline}`}>
              <span className={`gm-icon gm-icon-${g.key}`}><Icon size={20} aria-hidden="true" /></span>
              <strong>{g.title}</strong>
              <span className="gm-muted">{g.tagline}</span>
              <span className="gm-tags">{g.subjects.map((s) => <em key={s}>{s}</em>)}</span>
            </button>
          );
        })}
      </div>

      <h2 className="gm-section"><Sparkles size={15} aria-hidden="true" /> Party games (pass the device around)</h2>
      <div className="gm-grid">
        {party.map((g) => {
          const Icon = g.icon;
          return (
            <button key={g.key} type="button" className="gm-card glass-panel" onClick={() => { trackGameEvent("game_opened", g.key); setActive({ key: g.key }); }} aria-label={`${g.title}. ${g.tagline}`}>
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
