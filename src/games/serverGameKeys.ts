import type { GameKey } from "./types";

/** Stable bridge between the source-package keys and the existing Supabase catalogue keys. */
export const SERVER_GAME_KEY_BY_CLIENT_KEY: Readonly<Record<GameKey, string>> = Object.freeze({
  "target24": "target_24",
  "mental-math": "mental_math_sprint",
  "sequence-runner": "number_sequence_runner",
  "grid-match": "grid_match",
  "the-rescue": "the_rescue",
  "word-snap": "word_snap",
  "context-clues": "context_clues",
  "spelling-bee": "spelling_bee",
  "time-anchor": "time_anchor",
  "who-am-i": "who_am_i",
  "memory-match": "memory_match",
  "science-sorter": "science_sorter",
  "charades": "digital_charades",
  "taboo": "taboo_trivia",
});
