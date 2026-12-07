import { useEffect, useRef, useState } from "react";
import type { GameProps } from "../types";
import { generateSequenceRound, mulberry32 } from "../engine";
import { seconds, useCountdown, useKeyPress } from "../hooks";

const ROUNDS = 20;
const ROUND_MS = { junior: 10_000, middle: 8_000, senior: 6_000 } as const;

export default function SequenceRunner({ band, seed, onFinish }: GameProps) {
  const [rng] = useState(() => mulberry32(seed ?? Date.now()));
  const [startedAt] = useState(() => Date.now());
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState(() => generateSequenceRound(rng, band));
  const [picked, setPicked] = useState<number | null>(null); // -1 = timed out
  const [score, setScore] = useState(0);
  const correct = useRef(0);

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === current.correctIndex) { correct.current += 1; setScore((s) => s + 5); }
  };
  const left = useCountdown(ROUND_MS[band], picked === null, () => setPicked(-1), round);
  useKeyPress((key) => { if (["1", "2", "3"].includes(key)) choose(Number(key) - 1); }, picked === null);

  useEffect(() => {
    if (picked === null) return;
    const id = window.setTimeout(() => {
      if (round + 1 >= ROUNDS) {
        onFinish({ score: correct.current * 5, durationMs: Date.now() - startedAt, metadata: { correct: correct.current, rounds: ROUNDS, band } });
        return;
      }
      setCurrent(generateSequenceRound(rng, band));
      setPicked(null);
      setRound((r) => r + 1);
    }, 800);
    return () => window.clearTimeout(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  return (
    <div className="gm-play">
      <progress className="gm-bar" value={round + (picked === null ? 0 : 1)} max={ROUNDS} aria-label="Progress through the run" />
      <div className="gm-stats"><span>Round <strong>{round + 1}/{ROUNDS}</strong></span><span>Score <strong>{score}</strong></span><span>Time <strong>{picked === null ? seconds(left) : "–"}s</strong></span></div>
      <p className="gm-prompt">{current.prompt}</p>
      <div className="gm-row" role="group" aria-label="Choose a lane">
        {current.values.map((v, i) => {
          const state = picked === null ? "" : i === current.correctIndex ? " good" : picked === i ? " bad" : "";
          return <button key={i} type="button" className={"gm-choice" + state} onClick={() => choose(i)} disabled={picked !== null} aria-label={`Lane ${i + 1}: ${v}`}>{v}</button>;
        })}
      </div>
      <p className={"gm-feedback " + (picked === null ? "" : picked === current.correctIndex ? "gm-good" : "gm-bad")} role="status">
        {picked === null ? "Keys 1, 2 and 3 also work." : picked === current.correctIndex ? "Correct!" : picked === -1 ? "Time is up!" : "Not this time."}
      </p>
    </div>
  );
}
