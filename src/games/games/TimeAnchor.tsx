import { useState } from "react";
import type { GameProps } from "../types";
import { TIMELINE_RANGE, bandRank, clamp, mulberry32, shuffle, timelinePoints } from "../engine";
import { TIME_EVENTS } from "../content";

const EVENTS_PER_GAME = 6;

export default function TimeAnchor({ band, seed, onFinish }: GameProps) {
  const [min, max] = TIMELINE_RANGE[band];
  const [events] = useState(() =>
    shuffle(mulberry32(seed ?? Date.now()), TIME_EVENTS.filter((e) => bandRank(e.band) <= bandRank(band) && e.year >= min && e.year <= max)).slice(0, EVENTS_PER_GAME));
  const [startedAt] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState(Math.round((min + max) / 2));
  const [locked, setLocked] = useState(false);
  const [total, setTotal] = useState(0);
  const [earned, setEarned] = useState(0);
  const event = events[index];

  const lock = () => {
    const points = timelinePoints(guess - event.year);
    setEarned(points);
    setTotal((t) => t + points);
    setLocked(true);
  };
  const next = () => {
    if (index + 1 >= events.length) return onFinish({ score: total, durationMs: Date.now() - startedAt, metadata: { events: events.length, band } });
    setIndex(index + 1); setLocked(false); setGuess(Math.round((min + max) / 2));
  };

  return (
    <div className="gm-play">
      <div className="gm-stats"><span>Event <strong>{index + 1}/{events.length}</strong></span><span>Score <strong>{total}</strong></span></div>
      <p className="gm-prompt" style={{ fontSize: "clamp(17px,4vw,22px)" }}>{event.title}</p>
      <p className="gm-prompt" aria-live="polite">{guess}</p>
      <input className="gm-slider" type="range" min={min} max={max} step={1} value={guess} onChange={(e) => setGuess(Number(e.target.value))} disabled={locked} aria-label="Year" />
      <div className="gm-row">
        <input className="gm-input" style={{ maxWidth: 120 }} type="number" min={min} max={max} value={guess} disabled={locked} aria-label="Type a year"
          onChange={(e) => setGuess(clamp(Math.round(Number(e.target.value) || min), min, max))} />
        <button type="button" className="secondary-button compact-button" onClick={() => setGuess((g) => clamp(g - 1, min, max))} disabled={locked}>−1</button>
        <button type="button" className="secondary-button compact-button" onClick={() => setGuess((g) => clamp(g + 1, min, max))} disabled={locked}>+1</button>
      </div>
      {!locked && <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={lock}>Lock in</button>}
      {locked && (
        <>
          <p className={"gm-feedback " + (earned >= 12 ? "gm-good" : "gm-bad")} role="status">It happened in {event.year}. You were {Math.abs(guess - event.year)} year{Math.abs(guess - event.year) === 1 ? "" : "s"} away: +{earned} points.</p>
          <button type="button" className="primary-button" style={{ justifySelf: "center" }} onClick={next}>{index + 1 >= events.length ? "Finish" : "Next event"}</button>
        </>
      )}
    </div>
  );
}
