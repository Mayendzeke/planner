import { useState } from "react";
import type { GameProps } from "../types";
import { bandRank, mulberry32, pick, shuffle } from "../engine";
import { SORTER_ROUNDS } from "../content";

const MAX_ITEMS = 10;

export default function ScienceSorter({ band, seed, onFinish }: GameProps) {
  const [{ title, categories, items }] = useState(() => {
    const rng = mulberry32(seed ?? Date.now());
    const round = pick(rng, SORTER_ROUNDS.filter((r) => bandRank(r.band) <= bandRank(band)));
    const all = round.categories.flatMap((c) => c.items.map((item) => ({ item, category: c.name })));
    return { title: round.title, categories: round.categories.map((c) => c.name), items: shuffle(rng, all).slice(0, MAX_ITEMS) };
  });
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [correct, setCorrect] = useState(0);
  const current = items[index];

  const choose = (name: string) => {
    if (picked !== null) return;
    setPicked(name);
    if (name === current.category) setCorrect((c) => c + 1);
  };
  const next = () => {
    if (index + 1 >= items.length) return onFinish({ score: correct * 10, durationMs: Date.now() - startedAt, metadata: { correct, total: items.length, round: title, band } });
    setIndex(index + 1); setPicked(null);
  };

  return (
    <div className="gm-play">
      <p className="gm-lead" style={{ textAlign: "center" }}>{title}</p>
      <div className="gm-stats"><span>Item <strong>{index + 1}/{items.length}</strong></span><span>Correct <strong>{correct}</strong></span></div>
      <p className="gm-prompt">{current.item}</p>
      <div className="gm-row" role="group" aria-label="Groups">
        {categories.map((name) => {
          const state = picked === null ? "" : name === current.category ? " good" : name === picked ? " bad" : "";
          return <button key={name} type="button" className={"gm-choice" + state} style={{ fontSize: 15 }} onClick={() => choose(name)} disabled={picked !== null}>{name}</button>;
        })}
      </div>
      <p className={"gm-feedback " + (picked === current.category ? "gm-good" : "gm-bad")} role="status">{picked === null ? "" : picked === current.category ? "Correct!" : `${current.item} belongs with “${current.category}”.`}</p>
      {picked !== null && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= items.length ? "Finish" : "Next"}</button>}
    </div>
  );
}
