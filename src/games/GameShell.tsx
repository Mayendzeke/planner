import { Suspense, useRef, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import type { AgeBand, GameFinish, GameMeta } from "./types";
import { submitGameResult, type SubmitOutcome } from "./queue";
import { StudyTile } from "../icons/StudyTile";

type Phase = "intro" | "play" | "result";
type Status = SubmitOutcome | { status: "saving" } | { status: "practice" } | { status: "none" };

export default function GameShell({ meta, band, seed, onExit }: { meta: GameMeta; band: AgeBand; seed?: number; onExit: () => void }) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [practice, setPractice] = useState(false);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<GameFinish | null>(null);
  const [status, setStatus] = useState<Status>({ status: "none" });
  const finishedRound = useRef(-1);
  const Game = meta.component;

  const handleFinish = (raw: GameFinish) => {
    if (finishedRound.current === round) return; // a game can only finish once per round
    finishedRound.current = round;
    const score = Math.max(0, Math.min(meta.maxScore, Math.round(raw.score)));
    const finish = { ...raw, score };
    setResult(finish);
    setPhase("result");
    if (!meta.scored) return setStatus({ status: "none" });
    if (practice) return setStatus({ status: "practice" });
    setStatus({ status: "saving" });
    void submitGameResult({ gameKey: meta.key, score, durationMs: raw.durationMs, metadata: raw.metadata })
      .then(setStatus)
      .catch(() => setStatus({ status: "queued" }));
  };

  return (
    <section className="gm-shell glass-panel" aria-labelledby="gm-title">
      <header className="gm-head">
        <button type="button" className="secondary-button compact-button" onClick={onExit}><ArrowLeft size={15} /> Games</button>
        <h2 id="gm-title"><StudyTile name={meta.key} size={30} /> {meta.title}</h2>
      </header>

      {phase === "intro" && (
        <div className="gm-intro">
          <p className="gm-lead">{meta.tagline}</p>
          <h3>How to play</h3>
          <ol>{meta.howTo.map((line) => <li key={line}>{line}</li>)}</ol>
          {meta.scored && (
            <label className="gm-check">
              <input type="checkbox" checked={practice} onChange={(e) => setPractice(e.target.checked)} />
              <span>Practice mode (no XP, nothing is saved)</span>
            </label>
          )}
          <button type="button" className="primary-button" onClick={() => setPhase("play")}>Start</button>
        </div>
      )}

      {phase === "play" && (
        <Suspense fallback={<p role="status" className="gm-muted">Loading game…</p>}>
          <Game key={round} band={band} seed={seed} onFinish={handleFinish} />
        </Suspense>
      )}

      {phase === "result" && result && (
        <div className="gm-result" role="status" aria-live="polite">
          <p className="gm-big">{meta.scored ? `${result.score} points` : `${result.score} ${result.score === 1 ? "card" : "cards"}`}</p>
          <p className="gm-muted">Time: {Math.round(result.durationMs / 1000)} seconds</p>
          {status.status === "saving" && <p>Saving your result…</p>}
          {status.status === "practice" && <p>Practice round: no XP this time.</p>}
          {status.status === "queued" && <p>Saved on this device. Your XP will be added as soon as you are online.</p>}
          {status.status === "rejected" && <p className="gm-warn">This result could not be counted: {status.reason}</p>}
          {status.status === "synced" && (
            <>
              <p className="gm-xp">{status.xpGranted > 0 ? `+${status.xpGranted} XP` : "No XP this time (a daily limit may have been reached)."}</p>
              {status.level !== null && <p className="gm-muted">Level {status.level}{status.totalXp !== null ? ` · ${status.totalXp} XP in total` : ""}</p>}
              {status.newBadges.length > 0 && <p>New badge{status.newBadges.length > 1 ? "s" : ""}: {status.newBadges.join(", ")}</p>}
            </>
          )}
          <div className="gm-actions">
            <button type="button" className="primary-button" onClick={() => { setPhase("play"); setResult(null); setStatus({ status: "none" }); setRound((r) => r + 1); }}><RotateCcw size={15} /> Play again</button>
            <button type="button" className="secondary-button" onClick={onExit}>Back to games</button>
          </div>
        </div>
      )}
    </section>
  );
}
