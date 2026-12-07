import { useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import type { GameProps } from "../types";
import { mulberry32, normalizeAnswer, shuffle } from "../engine";
import { HANGMAN_WORDS } from "../content";

const WORDS_PER_GAME = 8;

export default function SpellingBee({ band, seed, onFinish }: GameProps) {
  const [words] = useState(() => shuffle(mulberry32(seed ?? Date.now()), HANGMAN_WORDS[band]).slice(0, WORDS_PER_GAME));
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<"asking" | "right" | "wrong">("asking");
  const [correct, setCorrect] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const entry = words[index];
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  const speak = () => {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(entry.w);
    utterance.lang = "en-GB";
    utterance.rate = 0.8;
    window.speechSynthesis.speak(utterance);
  };
  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (status !== "asking" || !value.trim()) return;
    const right = normalizeAnswer(value) === entry.w;
    setStatus(right ? "right" : "wrong");
    if (right) setCorrect((c) => c + 1);
  };
  const next = () => {
    if (index + 1 >= WORDS_PER_GAME) return onFinish({ score: correct * 10, durationMs: Date.now() - startedAt, metadata: { correct, total: WORDS_PER_GAME, band } });
    setIndex(index + 1); setValue(""); setStatus("asking");
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Word <strong>{index + 1}/{WORDS_PER_GAME}</strong></span><span>Correct <strong>{correct}</strong></span></div>
      <p className="gm-lead" style={{ textAlign: "center" }}>Clue: {entry.hint}</p>
      <p className="gm-muted" style={{ textAlign: "center" }}>{entry.w.length} letters, starts with “{entry.w[0]}”</p>
      <div className="gm-row">
        <button type="button" className="secondary-button" onClick={speak} disabled={!canSpeak}><Volume2 size={15} /> Hear the word</button>
      </div>
      {!canSpeak && <p className="gm-muted" style={{ textAlign: "center" }}>This device cannot read words aloud, so use the clue.</p>}
      <form onSubmit={check} className="gm-play">
        <input ref={inputRef} className="gm-input" value={value} onChange={(e) => setValue(e.target.value)} disabled={status !== "asking"} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Type the spelling" />
        {status === "asking" && <button type="submit" className="primary-button" style={{ justifySelf: "center" }}>Check</button>}
      </form>
      <p className={"gm-feedback " + (status === "right" ? "gm-good" : "gm-bad")} role="status">
        {status === "right" ? "Correct spelling!" : status === "wrong" ? `Not quite. It is spelled “${entry.w}”.` : ""}
      </p>
      {status !== "asking" && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= WORDS_PER_GAME ? "Finish" : "Next word"}</button>}
    </div>
  );
}
