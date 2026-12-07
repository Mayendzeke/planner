import { useMemo, useState } from "react";
import { Lightbulb } from "lucide-react";
import type { GameProps } from "../types";
import { boxShape, generateSudoku, mulberry32 } from "../engine";
import { useKeyPress } from "../hooks";

const CLUES = { junior: 8, middle: 40, senior: 32 } as const;

export default function GridMatch({ band, seed, onFinish }: GameProps) {
  const size = band === "junior" ? 4 : 9;
  const [puzzle] = useState(() => generateSudoku(mulberry32(seed ?? Date.now()), size, CLUES[band]));
  const [startedAt] = useState(() => Date.now());
  const [cells, setCells] = useState<number[]>(puzzle.puzzle);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongCell, setWrongCell] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [bh, bw] = boxShape(size);
  const shownValue = selected !== null ? cells[selected] : 0;
  const empties = useMemo(() => cells.filter((c) => c === 0).length, [cells]);

  const place = (index: number, digit: number, usedHint: boolean, mistakeCount: number, hintCount: number) => {
    const next = cells.slice();
    next[index] = digit;
    setCells(next);
    if (next.every((c) => c !== 0)) {
      const score = Math.max(20, 100 - 5 * mistakeCount - 10 * hintCount);
      onFinish({ score, durationMs: Date.now() - startedAt, metadata: { mistakes: mistakeCount, hints: hintCount, size, usedHint } });
    }
  };

  const enter = (digit: number) => {
    if (selected === null || puzzle.puzzle[selected] !== 0 || cells[selected] !== 0) return;
    if (puzzle.solution[selected] === digit) { setWrongCell(null); place(selected, digit, false, mistakes, hints); }
    else { setMistakes((m) => m + 1); setWrongCell(selected); }
  };
  const hint = () => {
    const target = selected !== null && cells[selected] === 0 ? selected : cells.findIndex((c) => c === 0);
    if (target < 0) return;
    setSelected(target);
    setHints((h) => h + 1);
    setWrongCell(null);
    place(target, puzzle.solution[target], true, mistakes, hints + 1);
  };
  useKeyPress((key) => { const d = Number(key); if (d >= 1 && d <= size) enter(d); });

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Empty <strong>{empties}</strong></span><span>Mistakes <strong>{mistakes}</strong></span><span>Hints <strong>{hints}</strong></span></div>
      <div className="gm-sudoku" style={{ ["--n" as string]: size }} role="grid" aria-label={`${size} by ${size} number grid`}>
        {cells.map((v, i) => {
          const r = Math.floor(i / size), c = i % size, given = puzzle.puzzle[i] !== 0;
          const cls = ["gm-cell", given ? "given" : v ? "mine" : "", selected === i ? "selected" : v && v === shownValue ? "same" : "", wrongCell === i ? "wrong" : "",
            (c + 1) % bw === 0 && c < size - 1 ? "edge-r" : "", (r + 1) % bh === 0 && r < size - 1 ? "edge-b" : ""].filter(Boolean).join(" ");
          return <button key={i} type="button" role="gridcell" className={cls} onClick={() => setSelected(i)} aria-label={`Row ${r + 1}, column ${c + 1}, ${v ? "number " + v : "empty"}`}>{v || ""}</button>;
        })}
      </div>
      <div className="gm-row" role="group" aria-label="Number pad">
        {Array.from({ length: size }, (_, k) => k + 1).map((d) => <button key={d} type="button" className="gm-choice" style={{ minWidth: 44, padding: "8px 12px" }} onClick={() => enter(d)}>{d}</button>)}
      </div>
      <div className="gm-row"><button type="button" className="secondary-button compact-button" onClick={hint}><Lightbulb size={14} /> Hint (−10)</button></div>
      <p className="gm-feedback gm-bad" role="status">{wrongCell !== null ? "That number does not fit there." : ""}</p>
    </div>
  );
}
