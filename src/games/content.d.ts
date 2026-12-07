import type { AgeBand } from "./engine";

export type HangmanWord = { w: string; hint: string };
export type ContextClue = { s: string; a: string; o: string[] };
export type TimeEvent = { id: string; title: string; year: number; band: AgeBand };
export type WhoAmIFigure = { id: string; band: AgeBand; accept: string[]; clues: string[] };
export type SorterRound = { id: string; title: string; band: AgeBand; categories: { name: string; items: string[] }[] };
export type MemoryDeck = { id: string; title: string; band: AgeBand; pairs: [string, string][] };
export type TabooCard = { target: string; forbidden: string[] };

export const HANGMAN_WORDS: Record<AgeBand, HangmanWord[]>;
export const CONTEXT_CLUES: Record<AgeBand, ContextClue[]>;
export const TIME_EVENTS: TimeEvent[];
export const WHO_AM_I: WhoAmIFigure[];
export const SORTER_ROUNDS: SorterRound[];
export const MEMORY_DECKS: MemoryDeck[];
export const TABOO_CARDS: TabooCard[];
export const CHARADES_PROMPTS: string[];
export const SNAP_BASES: string[];
export const DICTIONARY: string[];
