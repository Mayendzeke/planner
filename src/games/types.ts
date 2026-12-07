import type { ComponentType, LazyExoticComponent } from "react";
import type { LucideIcon } from "lucide-react";
import type { AgeBand } from "./engine";

export type { AgeBand };

export type GameFinish = {
  score: number;
  durationMs: number;
  metadata?: Record<string, unknown>;
};

export type GameProps = {
  band: AgeBand;
  /** Same seed = same puzzles (used for the daily challenge). */
  seed?: number;
  onFinish: (result: GameFinish) => void;
};

export type GameKey =
  | "target24" | "mental-math" | "sequence-runner" | "grid-match" | "the-rescue" | "word-snap"
  | "context-clues" | "spelling-bee" | "time-anchor" | "who-am-i" | "memory-match" | "science-sorter"
  | "charades" | "taboo";

export type GameMeta = {
  key: GameKey;
  title: string;
  tagline: string;
  howTo: string[];
  subjects: string[];
  /** Highest score the game can report. The server rule for this game must allow at least this. */
  maxScore: number;
  /** false = pass-and-play party game: never sends a result to the server and never earns XP. */
  scored: boolean;
  icon: LucideIcon;
  component: LazyExoticComponent<ComponentType<GameProps>>;
};
