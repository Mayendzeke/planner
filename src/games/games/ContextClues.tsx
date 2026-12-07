import { useState } from "react";
import type { GameProps } from "../types";
import { mulberry32, shuffle } from "../engine";
import { CONTEXT_CLUES } from "../content";

export default function ContextClues({ band, seed, onFinish }: GameProps) {
  const [questions] = useState(() => {
    const rng = mulberry32(seed ?? Date.now());
    return shuffle(rng, CONTEXT_CLUES[band]).map((q) => ({ ...q, o: shuffle(rng, q.o) }));
  });
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const q = questions[index];

  const choose = (option: string) => {
    if (picked !== null) return;
    setPicked(option);
    if (option === q.a) setCorrect((c) => c + 1);
  };
  const next = () => {
    if (index + 1 >= questions.length) return onFinish({ score: correct * 10, durationMs: Date.now() - startedAt, metadata: { correct, total: questions.length, band } });
    setIndex(index + 1); setPicked(null);
  };
  const [before, after] = q.s.split("____");
  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Question <strong>{index + 1}/{questions.length}</strong></span><span>Correct <strong>{correct}</strong></span></div>
      <p className="gm-prompt" style={{ fontSize: "clamp(17px,4vw,22px)" }}>{before}<u>{picked ?? "\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0"}</u>{after}</p>
      <div className="gm-row" role="group" aria-label="Choices">
        {q.o.map((o) => {
          const state = picked === null ? "" : o === q.a ? " good" : o === picked ? " bad" : "";
          return <button key={o} type="button" className={"gm-choice" + state} style={{ fontSize: 15 }} onClick={() => choose(o)} disabled={picked !== null}>{o}</button>;
        })}
      </div>
      <p className={"gm-feedback " + (picked === q.a ? "gm-good" : "gm-bad")} role="status">{picked === null ? "" : picked === q.a ? "Correct!" : `The best answer is “${q.a}”.`}</p>
      {picked !== null && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= questions.length ? "Finish" : "Next"}</button>}
    </div>
  );
}
