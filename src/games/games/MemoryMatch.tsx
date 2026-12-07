import { useEffect, useRef, useState } from "react";
import type { GameProps } from "../types";
import { memoryScore, mulberry32, pick, shuffle } from "../engine";
import { MEMORY_DECKS } from "../content";

type Card = { id: number; pair: number; text: string };

export default function MemoryMatch({ band, seed, onFinish }: GameProps) {
  const [{ cards, title, pairs }] = useState(() => {
    const rng = mulberry32(seed ?? Date.now());
    const deck = pick(rng, MEMORY_DECKS.filter((d) => d.band === band));
    const list: Card[] = deck.pairs.flatMap(([a, b], pair) => [{ id: pair * 2, pair, text: a }, { id: pair * 2 + 1, pair, text: b }]);
    return { cards: shuffle(rng, list), title: deck.title, pairs: deck.pairs.length };
  });
  const [startedAt] = useState(() => Date.now());
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const lock = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flip = (id: number) => {
    if (lock.current || open.includes(id)) return;
    const card = cards.find((c) => c.id === id);
    if (!card || matched.includes(card.pair)) return;
    const nextOpen = [...open, id];
    setOpen(nextOpen);
    if (nextOpen.length < 2) return;
    const [a, b] = nextOpen.map((i) => cards.find((c) => c.id === i)!);
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    if (a.pair === b.pair) {
      const nextMatched = [...matched, a.pair];
      setMatched(nextMatched);
      setOpen([]);
      if (nextMatched.length === pairs) onFinish({ score: memoryScore(nextMoves, pairs), durationMs: Date.now() - startedAt, metadata: { moves: nextMoves, pairs, deck: title, band } });
    } else {
      lock.current = true;
      timer.current = window.setTimeout(() => { setOpen([]); lock.current = false; }, 900);
    }
  };

  return (
    <div className="gm-play">
      <p className="gm-lead" style={{ textAlign: "center" }}>{title}: match each card with its partner.</p>
      <div className="gm-stats"><span>Moves <strong>{moves}</strong></span><span>Pairs <strong>{matched.length}/{pairs}</strong></span></div>
      <div className="gm-cards">
        {cards.map((c) => {
          const isDone = matched.includes(c.pair), isOpen = open.includes(c.id);
          return (
            <button key={c.id} type="button" className={"gm-flip" + (isDone ? " done" : isOpen ? " open" : "")} onClick={() => flip(c.id)} aria-label={isDone || isOpen ? c.text : "Hidden card"} aria-pressed={isOpen || isDone}>
              {isDone || isOpen ? c.text : "?"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
