import { useRef, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import type { GameProps } from "../types";
import { TARGET_CONFIG, applyOp, formatValue, generateTargetPuzzle, mulberry32 } from "../engine";

type Item = { id: number; value: number };
const PUZZLES = 5;

export default function Target24({ band, seed, onFinish }: GameProps) {
  const cfg = TARGET_CONFIG[band];
  const [puzzles] = useState(() => {
    const rng = mulberry32(seed ?? Date.now());
    return Array.from({ length: PUZZLES }, () => generateTargetPuzzle(rng, band));
  });
  const [startedAt] = useState(() => Date.now());
  const nextId = useRef(100);
  const [index, setIndex] = useState(0);
  const puzzle = puzzles[index];
  const fresh = (i: number): Item[] => puzzles[i].numbers.map((value, id) => ({ id, value }));
  const [items, setItems] = useState<Item[]>(() => fresh(0));
  const [history, setHistory] = useState<Item[][]>([]);
  const [first, setFirst] = useState<number | null>(null);
  const [op, setOp] = useState<string | null>(null);
  const [solved, setSolved] = useState(0);
  const [message, setMessage] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false); // current puzzle finished (solved or skipped)

  const clearSelection = () => { setFirst(null); setOp(null); };

  const tapNumber = (i: number) => {
    if (done) return;
    if (first === null) return setFirst(i);
    if (first === i) return clearSelection();
    if (op === null) return setFirst(i);
    const a = items[first], b = items[i];
    const result = applyOp(a.value, b.value, op, cfg);
    if (result === null) {
      setMessage(band === "junior" ? "That move is not allowed in Target 10 (no negatives or fractions)." : "That move is not allowed (you cannot divide by zero).");
      return clearSelection();
    }
    const next = items.filter((_, k) => k !== first && k !== i).concat({ id: nextId.current++, value: result });
    setHistory((h) => [...h, items]);
    setItems(next);
    clearSelection();
    setMessage("");
    if (next.length === 1) {
      if (Math.abs(next[0].value - puzzle.target) < 1e-6) {
        setSolved((s) => s + 1);
        setMessage("Solved! Well done.");
        setDone(true);
      } else {
        setMessage(`You ended on ${formatValue(next[0].value)}, not ${puzzle.target}. Undo or reset and try again.`);
      }
    }
  };

  const reset = () => { setItems(fresh(index)); setHistory([]); clearSelection(); setMessage(""); };
  const undo = () => {
    setHistory((h) => {
      if (!h.length) return h;
      setItems(h[h.length - 1]);
      return h.slice(0, -1);
    });
    clearSelection();
    setMessage("");
  };
  const advance = () => {
    if (index + 1 >= PUZZLES) {
      onFinish({ score: solved * 20, durationMs: Date.now() - startedAt, metadata: { solved, total: PUZZLES, band } });
      return;
    }
    const next = index + 1;
    setIndex(next); setItems(fresh(next)); setHistory([]); clearSelection(); setMessage(""); setRevealed(false); setDone(false);
  };

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Puzzle <strong>{index + 1}/{PUZZLES}</strong></span><span>Solved <strong>{solved}</strong></span></div>
      <p className="gm-prompt" aria-live="polite">Make {puzzle.target}</p>
      <div className="gm-row" role="group" aria-label="Numbers">
        {items.map((it, i) => (
          <button key={it.id} type="button" className={"gm-choice" + (first === i ? " selected" : "")} onClick={() => tapNumber(i)} disabled={done} aria-pressed={first === i}>
            {formatValue(it.value)}
          </button>
        ))}
      </div>
      <div className="gm-row" role="group" aria-label="Operations">
        {cfg.ops.map((o) => (
          <button key={o} type="button" className={"gm-choice" + (op === o ? " selected" : "")} onClick={() => first !== null && setOp(o)} disabled={done || first === null} aria-pressed={op === o} aria-label={o === "-" ? "minus" : o === "×" ? "times" : o === "÷" ? "divide" : "plus"}>
            {o === "-" ? "−" : o}
          </button>
        ))}
      </div>
      <p className="gm-feedback" role="status">{message}</p>
      {revealed && <p className="gm-muted" role="status">One way to solve it: {puzzle.solution}</p>}
      <div className="gm-row">
        <button type="button" className="secondary-button compact-button" onClick={undo} disabled={!history.length || done}><Undo2 size={14} /> Undo</button>
        <button type="button" className="secondary-button compact-button" onClick={reset} disabled={done}><RotateCcw size={14} /> Reset</button>
        {!done && !revealed && <button type="button" className="secondary-button compact-button" onClick={() => { setRevealed(true); setDone(true); }}>Show a solution (no points)</button>}
        {done && <button type="button" className="primary-button compact-button" onClick={advance}>{index + 1 >= PUZZLES ? "Finish" : "Next puzzle"}</button>}
      </div>
    </div>
  );
}
