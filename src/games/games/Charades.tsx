import { useState } from "react";
import type { GameProps } from "../types";
import { mulberry32, shuffle } from "../engine";
import { CHARADES_PROMPTS } from "../content";
import { seconds, useCountdown } from "../hooks";

const TOTAL_MS = 60_000;

export default function Charades({ seed, onFinish }: GameProps) {
  const [deck] = useState(() => shuffle(mulberry32(seed ?? Date.now()), CHARADES_PROMPTS));
  const [index, setIndex] = useState(0);
  const [got, setGot] = useState(0);
  const [ended, setEnded] = useState(false);
  const left = useCountdown(TOTAL_MS, !ended, () => setEnded(true));
  const advance = () => setIndex((i) => (i + 1) % deck.length);

  if (ended) {
    return (
      <div className="gm-play">
        <p className="gm-prompt">Time is up!</p>
        <p className="gm-lead" style={{ textAlign: "center" }}>Your team guessed {got} word{got === 1 ? "" : "s"}.</p>
        <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={() => onFinish({ score: got, durationMs: TOTAL_MS })}>Finish</button>
      </div>
    );
  }
  return (
    <div className="gm-play">
      <progress className="gm-bar" value={left} max={TOTAL_MS} aria-label="Time left" />
      <div className="gm-stats"><span>Time <strong>{seconds(left)}s</strong></span><span>Guessed <strong>{got}</strong></span></div>
      <p className="gm-muted" style={{ textAlign: "center" }}>Only the person acting should look at the screen.</p>
      <p className="gm-prompt">{deck[index]}</p>
      <div className="gm-row">
        <button type="button" className="primary-button" onClick={() => { setGot((g) => g + 1); advance(); }}>Got it</button>
        <button type="button" className="secondary-button" onClick={advance}>Pass</button>
      </div>
    </div>
  );
}
