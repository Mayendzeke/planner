import { useState } from "react";
import type { GameProps } from "../types";
import { mulberry32, shuffle } from "../engine";
import { TABOO_CARDS } from "../content";
import { seconds, useCountdown } from "../hooks";

const TOTAL_MS = 60_000;

export default function Taboo({ seed, onFinish }: GameProps) {
  const [deck] = useState(() => shuffle(mulberry32(seed ?? Date.now()), TABOO_CARDS));
  const [index, setIndex] = useState(0);
  const [got, setGot] = useState(0);
  const [buzzed, setBuzzed] = useState(0);
  const [ended, setEnded] = useState(false);
  const left = useCountdown(TOTAL_MS, !ended, () => setEnded(true));
  const card = deck[index % deck.length];
  const advance = () => setIndex((i) => i + 1);
  const score = Math.max(0, got - buzzed);

  if (ended) {
    return (
      <div className="gm-play">
        <p className="gm-prompt">Time is up!</p>
        <p className="gm-lead" style={{ textAlign: "center" }}>Got it: {got}. Buzzed: {buzzed}. Round score: {score}.</p>
        <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={() => onFinish({ score, durationMs: TOTAL_MS })}>Finish</button>
      </div>
    );
  }
  return (
    <div className="gm-play">
      <progress className="gm-bar" value={left} max={TOTAL_MS} aria-label="Time left" />
      <div className="gm-stats"><span>Time <strong>{seconds(left)}s</strong></span><span>Got it <strong>{got}</strong></span><span>Buzzed <strong>{buzzed}</strong></span></div>
      <div className="gm-taboo">
        <p className="gm-prompt">{card.target}</p>
        <p className="gm-muted">Do not say:</p>
        <div className="gm-forbidden">{card.forbidden.map((w) => <span key={w}>{w}</span>)}</div>
      </div>
      <div className="gm-row">
        <button type="button" className="primary-button" onClick={() => { setGot((g) => g + 1); advance(); }}>Got it (+1)</button>
        <button type="button" className="secondary-button" onClick={advance}>Skip</button>
        <button type="button" className="danger-button" onClick={() => { setBuzzed((b) => b + 1); advance(); }}>Buzzed (−1)</button>
      </div>
    </div>
  );
}
