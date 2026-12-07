import { useEffect, useRef, useState } from "react";
import type { GameProps } from "../types";
import { generateMathQuestion, mulberry32, parseIntegerAnswer } from "../engine";
import { seconds, useCountdown } from "../hooks";

const TOTAL_MS = 60_000;

export default function MentalMath({ band, seed, onFinish }: GameProps) {
  const [rng] = useState(() => mulberry32(seed ?? Date.now()));
  const [question, setQuestion] = useState(() => generateMathQuestion(rng, band, 0));
  const [value, setValue] = useState("");
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [feedback, setFeedback] = useState<"" | "good" | "bad">("");
  const finished = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const counts = useRef({ correct: 0, wrong: 0 });

  const left = useCountdown(TOTAL_MS, true, () => {
    if (finished.current) return;
    finished.current = true;
    onFinish({ score: Math.min(200, counts.current.correct * 5), durationMs: TOTAL_MS, metadata: { correct: counts.current.correct, wrong: counts.current.wrong, band } });
  });

  useEffect(() => inputRef.current?.focus(), [question]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished.current) return;
    const n = parseIntegerAnswer(value);
    if (n === null) return;
    const right = n === question.answer;
    counts.current = { correct: counts.current.correct + (right ? 1 : 0), wrong: counts.current.wrong + (right ? 0 : 1) };
    setCorrect(counts.current.correct);
    setWrong(counts.current.wrong);
    setFeedback(right ? "good" : "bad");
    setValue("");
    setQuestion(generateMathQuestion(rng, band, counts.current.correct));
  };

  return (
    <div className="gm-play">
      <progress className="gm-bar" value={left} max={TOTAL_MS} aria-label="Time left" />
      <div className="gm-stats"><span>Time <strong>{seconds(left)}s</strong></span><span>Correct <strong>{correct}</strong></span><span>Missed <strong>{wrong}</strong></span></div>
      <p className="gm-prompt">{question.prompt} = ?</p>
      <form onSubmit={submit} className="gm-play">
        <input ref={inputRef} className="gm-input" value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" autoComplete="off" aria-label="Your answer" />
        <button type="submit" className="primary-button" style={{ justifySelf: "center" }}>Answer</button>
      </form>
      <p className={"gm-feedback " + (feedback === "good" ? "gm-good" : feedback === "bad" ? "gm-bad" : "")} role="status">{feedback === "good" ? "Correct!" : feedback === "bad" ? "Not quite. Next one!" : ""}</p>
    </div>
  );
}
