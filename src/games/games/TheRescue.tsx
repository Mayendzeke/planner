import { useState } from "react";
import type { GameProps } from "../types";
import { mulberry32, shuffle } from "../engine";
import { HANGMAN_WORDS } from "../content";
import { useKeyPress } from "../hooks";

const WORDS_PER_GAME = 5;
const MAX_WRONG = 6;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export default function TheRescue({ band, seed, onFinish }: GameProps) {
  const [words] = useState(() => shuffle(mulberry32(seed ?? Date.now()), HANGMAN_WORDS[band]).slice(0, WORDS_PER_GAME));
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [guessed, setGuessed] = useState<string[]>([]);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(0);

  const entry = words[index];
  const wrong = guessed.filter((l) => !entry.w.includes(l)).length;

  const guess = (letter: string) => {
    if (status !== "playing" || guessed.includes(letter)) return;
    const next = [...guessed, letter];
    setGuessed(next);
    const wrongNow = next.filter((l) => !entry.w.includes(l)).length;
    if ([...entry.w].every((ch) => next.includes(ch))) {
      setScore((s) => s + 10 + 2 * (MAX_WRONG - wrongNow));
      setSaved((n) => n + 1);
      setStatus("won");
    } else if (wrongNow >= MAX_WRONG) {
      setStatus("lost");
    }
  };
  useKeyPress((key) => { const k = key.toLowerCase(); if (k.length === 1 && ALPHABET.includes(k)) guess(k); }, status === "playing");

  const next = () => {
    if (index + 1 >= WORDS_PER_GAME) {
      onFinish({ score: Math.min(100, score), durationMs: Date.now() - startedAt, metadata: { rescued: saved, words: WORDS_PER_GAME, band } });
      return;
    }
    setIndex(index + 1); setGuessed([]); setStatus("playing");
  };

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Word <strong>{index + 1}/{WORDS_PER_GAME}</strong></span><span>Score <strong>{score}</strong></span></div>
      <p className="gm-lead">Help the explorer reach the shore before the tide rises. Each wrong letter raises the water.</p>
      <label className="gm-muted">Tide level: {wrong} of {MAX_WRONG}<progress className="gm-bar" value={wrong} max={MAX_WRONG} /></label>
      <p className="gm-muted">Clue: {entry.hint}</p>
      <div className="gm-word" aria-label={`Word with ${entry.w.length} letters`}>
        {[...entry.w].map((ch, i) => <span key={i} className="gm-slot">{guessed.includes(ch) || status === "lost" ? ch : ""}</span>)}
      </div>
      <div className="gm-keyboard" role="group" aria-label="Letters">
        {ALPHABET.map((l) => <button key={l} type="button" className="gm-key" onClick={() => guess(l)} disabled={guessed.includes(l) || status !== "playing"}>{l}</button>)}
      </div>
      <p className={"gm-feedback " + (status === "won" ? "gm-good" : status === "lost" ? "gm-bad" : "")} role="status">
        {status === "won" ? "Rescued! The explorer is safe." : status === "lost" ? `The tide won this time. The word was “${entry.w}”.` : ""}
      </p>
      {status !== "playing" && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= WORDS_PER_GAME ? "Finish" : "Next word"}</button>}
    </div>
  );
}
