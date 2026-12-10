import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, CloudOff, Sparkles } from "lucide-react";
import type { StudentProfile } from "../components/StudentOnboarding";
import { BANDS, bandFromProfile, dailySeed } from "./engine";
import { GAMES, gameByKey } from "./registry";
import GameShell from "./GameShell";
import { StudyTile } from "../icons/StudyTile";
import { pendingResultCount, startGameSync } from "./queue";
import type { AgeBand } from "./types";
import "./games.css";

const BAND_LABEL: Record<AgeBand, string> = { junior: "Junior (under 11)", middle: "Middle (11 to 14)", senior: "Senior (15 and over)" };

export default function GamesHub({ profile }: { profile: Partial<StudentProfile> | null }) {
  const autoBand = useMemo(() => bandFromProfile(profile), [profile]);
  const [band, setBand] = useState<AgeBand>(autoBand);
  const [active, setActive] = useState<{ key: string; seed?: number } | null>(null);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => setBand(autoBand), [autoBand]);
  useEffect(() => {
    const refresh = () => void pendingResultCount().then(setWaiting).catch(() => setWaiting(0));
    refresh();
    return startGameSync(refresh);
  }, []);

  const meta = active ? gameByKey(active.key) : undefined;
  if (active && meta) {
    return <GameShell meta={meta} band={band} seed={active.seed} onExit={() => { setActive(null); void pendingResultCount().then(setWaiting); }} />;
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
        <button type="button" className="primary-button" onClick={() => setActive({ key: "target24", seed: dailySeed() })}>
          <CalendarCheck size={15} /> Daily challenge
        </button>
        <p className="gm-muted gm-offline"><CloudOff size={14} aria-hidden="true" /> All games work offline.{waiting > 0 ? ` ${waiting} result${waiting > 1 ? "s" : ""} waiting to sync.` : ""}</p>
      </div>

      <h2 className="gm-section">Play and earn XP</h2>
      <div className="gm-grid">
        {scored.map((g) => (
          <button key={g.key} type="button" className="gm-card glass-panel" onClick={() => setActive({ key: g.key })} aria-label={`${g.title}. ${g.tagline}`}>
            <StudyTile name={g.key} size={48} />
            <strong>{g.title}</strong>
            <span className="gm-muted">{g.tagline}</span>
            <span className="gm-tags">{g.subjects.map((s) => <em key={s}>{s}</em>)}</span>
          </button>
        ))}
      </div>

      <h2 className="gm-section"><Sparkles size={15} aria-hidden="true" /> Party games (pass the device around)</h2>
      <div className="gm-grid">
        {party.map((g) => (
          <button key={g.key} type="button" className="gm-card glass-panel" onClick={() => setActive({ key: g.key })} aria-label={`${g.title}. ${g.tagline}`}>
            <StudyTile name={g.key} size={48} />
            <strong>{g.title}</strong>
            <span className="gm-muted">{g.tagline}</span>
            <span className="gm-tags"><em>No XP</em></span>
          </button>
        ))}
      </div>
    </div>
  );
}
