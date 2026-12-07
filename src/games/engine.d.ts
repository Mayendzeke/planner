export type AgeBand = "junior" | "middle" | "senior";
export type Rng = () => number;
export type TargetConfig = { count: number; max: number; target: number; ops: string[]; allowNegative: boolean; allowFractions: boolean };
export type TargetPuzzle = { numbers: number[]; target: number; solution: string; cfg: TargetConfig };
export type MathQuestion = { prompt: string; answer: number };
export type SequenceKind = "multiple" | "next" | "geom" | "factor" | "prime" | "square" | "fib" | "squareSeq" | "solve";
export type SequenceRound = { kind: SequenceKind; param: number; expected?: number; prompt: string; values: number[]; correctIndex: number };
export type SudokuPuzzle = { size: number; puzzle: number[]; solution: number[] };

export const BANDS: AgeBand[];
export function bandRank(band: AgeBand): number;
export function mulberry32(seed: number): Rng;
export function hashString(text: string): number;
export function randInt(rng: Rng, min: number, max: number): number;
export function pick<T>(rng: Rng, list: readonly T[]): T;
export function clamp(n: number, min: number, max: number): number;
export function shuffle<T>(rng: Rng, list: readonly T[]): T[];
export function dailySeed(date?: Date): number;
export function bandFromProfile(profile: { dateOfBirth?: string; level?: string; qualificationLevel?: string; institutionType?: string; grade?: string } | null | undefined): AgeBand;

export const TARGET_CONFIG: Record<AgeBand, TargetConfig>;
export function applyOp(a: number, b: number, op: string, cfg: TargetConfig): number | null;
export function solveTarget(numbers: number[], cfg: TargetConfig): string | null;
export function generateTargetPuzzle(rng: Rng, band: AgeBand): TargetPuzzle;
export function formatValue(v: number): string;

export function generateMathQuestion(rng: Rng, band: AgeBand, step?: number): MathQuestion;
export function parseIntegerAnswer(text: string): number | null;

export function isPrime(n: number): boolean;
export function isSquare(n: number): boolean;
export function generateSequenceRound(rng: Rng, band: AgeBand): SequenceRound;

export function boxShape(n: number): [number, number];
export function countSolutions(cells: number[], n: number, limit?: number): number;
export function generateSudoku(rng: Rng, n: number, clues: number): SudokuPuzzle;

export function canBuild(word: string, letters: string): boolean;
export function validWordsFor(letters: string, dictionary: readonly string[], minLength?: number): string[];
export function snapPoints(word: string): number;
export function normalizeAnswer(text: string): string;
export function levenshtein(a: string, b: string): number;
export function matchesAnswer(input: string, accepted: readonly string[]): boolean;

export function timelinePoints(diffYears: number): number;
export const TIMELINE_RANGE: Record<AgeBand, [number, number]>;
export function memoryScore(moves: number, pairs: number): number;
