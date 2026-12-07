import { useState } from "react";
import type { GameProps } from "../types";
import { bandRank, matchesAnswer, mulberry32, shuffle } from "../engine";
import { WHO_AM_I } from "../content";

const ROUNDS = 5;

export default function WhoAmI({ band, seed, onFinish }: GameProps) {
  const [figures] = useState(() => shuffle(mulberry32(seed ?? Date.now()), WHO_AM_I.filter((f) => bandRank(f.band) <= bandRank(band))).slice(0, ROUNDS));
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(1);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<"asking" | "right" | "revealed">("asking");
  const [message, setMessage] = useState("");
  const [total, setTotal] = useState(0);
  const figure = figures[index];

  const guess = (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== "asking" || !value.trim()) return;
    if (matchesAnswer(value, figure.accept)) {
      setTotal((t) => t + Math.max(2, 12 - 2 * shown));
      setStatus("right");
      setMessage(`Yes! It is ${figure.accept[0]}. +${Math.max(2, 12 - 2 * shown)} points.`);
    } else {
      setMessage("Not quite. Try again, or reveal another clue.");
    }
    setValue("");
  };
  const reveal = () => setShown((s) => Math.min(figure.clues.length, s + 1));
  const giveUp = () => { setStatus("revealed"); setMessage(`It was ${figure.accept[0]}. No points this time.`); };
  const next = () => {
    if (index + 1 >= figures.length) return onFinish({ score: total, durationMs: Date.now() - startedAt, metadata: { figures: figures.length, band } });
    setIndex(index + 1); setShown(1); setStatus("asking"); setMessage(""); setValue("");
  };

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Person <strong>{index + 1}/{figures.length}</strong></span><span>Score <strong>{total}</strong></span><span>Clue <strong>{shown}/{figure.clues.length}</strong></span></div>
      <ol className="gm-clues" aria-label="Clues">{figure.clues.slice(0, shown).map((c) => <li key={c}>{c}</li>)}</ol>
      <form onSubmit={guess} className="gm-play">
        <input className="gm-input" value={value} onChange={(e) => setValue(e.target.value)} disabled={status !== "asking"} autoComplete="off" aria-label="Who am I?" placeholder="Who am I?" />
        {status === "asking" && (
          <div className="gm-row">
            <button type="submit" className="primary-button compact-button">Guess</button>
            <button type="button" className="secondary-button compact-button" onClick={reveal} disabled={shown >= figure.clues.length}>Reveal next clue</button>
            <button type="button" className="secondary-button compact-button" onClick={giveUp}>Give up</button>
          </div>
        )}
      </form>
      <p className={"gm-feedback " + (status === "right" ? "gm-good" : "gm-bad")} role="status">{message}</p>
      {status !== "asking" && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= figures.length ? "Finish" : "Next person"}</button>}
    </div>
  );
}
