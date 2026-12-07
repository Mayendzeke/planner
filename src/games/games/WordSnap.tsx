import { useMemo, useState } from "react";
import { Delete, Shuffle as ShuffleIcon } from "lucide-react";
import type { GameProps } from "../types";
import { mulberry32, pick, shuffle, snapPoints, validWordsFor } from "../engine";
import { DICTIONARY, SNAP_BASES } from "../content";
import { seconds, useCountdown, useKeyPress } from "../hooks";

type Tile = { id: number; ch: string };

export default function WordSnap({ band, seed, onFinish }: GameProps) {
  const totalMs = band === "junior" ? 90_000 : 60_000;
  const [rng] = useState(() => mulberry32(seed ?? Date.now()));
  const [base] = useState(() => pick(rng, SNAP_BASES));
  const valid = useMemo(() => new Set(validWordsFor(base, DICTIONARY)), [base]);
  const [tiles, setTiles] = useState<Tile[]>(() => shuffle(rng, [...base]).map((ch, id) => ({ id, ch })));
  const [chosen, setChosen] = useState<number[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [ended, setEnded] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const score = Math.min(100, found.reduce((sum, w) => sum + snapPoints(w), 0));
  const left = useCountdown(totalMs, !ended, () => setEnded(true));

  const word = chosen.map((id) => tiles.find((t) => t.id === id)?.ch ?? "").join("");
  const add = (id: number) => { if (!chosen.includes(id)) setChosen([...chosen, id]); };
  const submit = () => {
    if (word.length < 3) return setMessage("Words need at least 3 letters.");
    if (found.includes(word)) setMessage("You already found that one.");
    else if (!valid.has(word)) setMessage("Not in our word list. Try another!");
    else { setFound([...found, word]); setMessage(`+${snapPoints(word)} for “${word}”`); }
    setChosen([]);
  };
  useKeyPress((key) => {
    if (ended) return;
    if (key === "Enter") return submit();
    if (key === "Backspace") return setChosen((c) => c.slice(0, -1));
    const tile = tiles.find((t) => t.ch === key.toLowerCase() && !chosen.includes(t.id));
    if (tile) add(tile.id);
  });

  if (ended) {
    const missed = [...valid].filter((w) => !found.includes(w)).slice(0, 12);
    return (
      <div className="gm-play">
        <p className="gm-prompt">Time is up!</p>
        <p className="gm-lead">You found {found.length} word{found.length === 1 ? "" : "s"} from “{base}”: {found.join(", ") || "none yet"}.</p>
        {missed.length > 0 && <p className="gm-muted">Some you could still find: {missed.join(", ")}</p>}
        <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={() => onFinish({ score, durationMs: Date.now() - startedAt, metadata: { words: found.length, base, band } })}>See my score</button>
      </div>
    );
  }
  return (
    <div className="gm-play">
      <progress className="gm-bar" value={left} max={totalMs} aria-label="Time left" />
      <div className="gm-stats"><span>Time <strong>{seconds(left)}s</strong></span><span>Words <strong>{found.length}</strong></span><span>Score <strong>{score}</strong></span></div>
      <p className="gm-prompt" aria-live="polite">{word || "…"}</p>
      <div className="gm-letters" role="group" aria-label="Letters">
        {tiles.map((t) => <button key={t.id} type="button" className="gm-tile" onClick={() => add(t.id)} disabled={chosen.includes(t.id)}>{t.ch}</button>)}
      </div>
      <div className="gm-row">
        <button type="button" className="primary-button compact-button" onClick={submit}>Enter</button>
        <button type="button" className="secondary-button compact-button" onClick={() => setChosen((c) => c.slice(0, -1))} aria-label="Delete last letter"><Delete size={14} /></button>
        <button type="button" className="secondary-button compact-button" onClick={() => { setTiles(shuffle(rng, tiles)); setChosen([]); }}><ShuffleIcon size={14} /> Shuffle</button>
      </div>
      <p className="gm-feedback" role="status">{message}</p>
      <p className="gm-muted">Found: {found.join(", ") || "nothing yet"}</p>
    </div>
  );
}
