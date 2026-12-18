import { lazy } from "react";
import { Ban, BookOpen, Clock, CircleHelp, FlaskConical, Footprints, Grid3x3, Layers, LifeBuoy, Shuffle, Target, Users, Volume2, Zap } from "lucide-react";
import type { GameMeta } from "./types";

// Keep the lazy game imports in one registry so Settings can deliberately
// prepare every game chunk for offline use without opening each game first.
const gameModuleLoaders = {
  target24: () => import("./games/Target24"),
  mentalMath: () => import("./games/MentalMath"),
  sequenceRunner: () => import("./games/SequenceRunner"),
  gridMatch: () => import("./games/GridMatch"),
  theRescue: () => import("./games/TheRescue"),
  wordSnap: () => import("./games/WordSnap"),
  contextClues: () => import("./games/ContextClues"),
  spellingBee: () => import("./games/SpellingBee"),
  timeAnchor: () => import("./games/TimeAnchor"),
  whoAmI: () => import("./games/WhoAmI"),
  memoryMatch: () => import("./games/MemoryMatch"),
  scienceSorter: () => import("./games/ScienceSorter"),
  charades: () => import("./games/Charades"),
  taboo: () => import("./games/Taboo"),
};

export async function prepareOfflineGameModules(): Promise<void> {
  await Promise.all(Object.values(gameModuleLoaders).map(load => load()));
}

/**
 * Game keys and maxScore values are part of the contract with the database:
 * every scored game needs a matching row in `game_rules` (see docs/games.md).
 */
export const GAMES: GameMeta[] = [
  {
    key: "target24", title: "Target 24", tagline: "Combine the numbers to hit the target. Little ones play Target 10 with three numbers.",
    howTo: ["Tap a number, then an operation (+, −, ×, ÷), then a second number.", "The two numbers become one. Keep going until one number is left.", "Use every number exactly once. Solve 5 puzzles. Undo and Reset are free."],
    subjects: ["Mathematics"], maxScore: 100, scored: true, icon: Target,
    component: lazy(gameModuleLoaders.target24),
  },
  {
    key: "mental-math", title: "Mental Math Sprint", tagline: "60 seconds. Answer as many sums as you can. They get harder as you go.",
    howTo: ["Type the answer and press Enter.", "Wrong answers do not lose points, but they waste time.", "The questions get harder every few correct answers."],
    subjects: ["Mathematics"], maxScore: 200, scored: true, icon: Zap,
    component: lazy(gameModuleLoaders.mentalMath),
  },
  {
    key: "sequence-runner", title: "Number Sequence Runner", tagline: "Run through 20 quick number puzzles: patterns, primes, factors and more.",
    howTo: ["Pick the correct lane before the timer runs out.", "Use the three buttons, or the keys 1, 2 and 3.", "20 rounds. A wrong answer or a timeout scores nothing."],
    subjects: ["Mathematics"], maxScore: 100, scored: true, icon: Footprints,
    component: lazy(gameModuleLoaders.sequenceRunner),
  },
  {
    key: "grid-match", title: "Grid Match", tagline: "A number grid puzzle with exactly one solution.",
    howTo: ["Tap an empty square, then tap a number.", "Every row, column and box must contain each number once.", "A wrong number costs points. A hint costs more."],
    subjects: ["Mathematics", "Logic"], maxScore: 100, scored: true, icon: Grid3x3,
    component: lazy(gameModuleLoaders.gridMatch),
  },
  {
    key: "the-rescue", title: "The Rescue", tagline: "Guess the word to get the explorer safely to shore before the tide rises.",
    howTo: ["Guess letters one at a time. Read the clue under the word.", "Each wrong letter raises the tide. Six wrong letters and the word is lost.", "5 words. Fewer mistakes means more points."],
    subjects: ["English", "Spelling"], maxScore: 100, scored: true, icon: LifeBuoy,
    component: lazy(gameModuleLoaders.theRescue),
  },
  {
    key: "word-snap", title: "Word Snap", tagline: "Make as many words as you can from seven letters.",
    howTo: ["Tap the letters in order to build a word, then press Enter.", "Words must have at least 3 letters.", "Longer words score more. Our word list is small, so a real word may sometimes be missing."],
    subjects: ["English"], maxScore: 100, scored: true, icon: Shuffle,
    component: lazy(gameModuleLoaders.wordSnap),
  },
  {
    key: "context-clues", title: "Context Clues", tagline: "Work out the missing word from the rest of the sentence.",
    howTo: ["Read the sentence carefully.", "Choose the word that fits best.", "6 sentences. Each correct answer scores 10."],
    subjects: ["English", "Vocabulary"], maxScore: 100, scored: true, icon: BookOpen,
    component: lazy(gameModuleLoaders.contextClues),
  },
  {
    key: "spelling-bee", title: "Spelling Bee", tagline: "Listen to the word, read the clue, then spell it.",
    howTo: ["Press Hear the word (if your device can speak). The clue is always shown.", "Type the spelling and press Check.", "8 words. Each correct spelling scores 10."],
    subjects: ["English", "Spelling"], maxScore: 100, scored: true, icon: Volume2,
    component: lazy(gameModuleLoaders.spellingBee),
  },
  {
    key: "time-anchor", title: "Time Anchor", tagline: "Place events on the timeline. The closer you are, the more you score.",
    howTo: ["Read the event.", "Move the slider or type the year, then press Lock in.", "6 events. An exact year scores 20."],
    subjects: ["History"], maxScore: 120, scored: true, icon: Clock,
    component: lazy(gameModuleLoaders.timeAnchor),
  },
  {
    key: "who-am-i", title: "Who Am I?", tagline: "Guess the person from the clues. Fewer clues means more points.",
    howTo: ["You start with one clue. Type your guess.", "Not sure? Reveal the next clue, but each one costs points.", "5 people. Small spelling mistakes are accepted."],
    subjects: ["History", "General knowledge"], maxScore: 60, scored: true, icon: CircleHelp,
    component: lazy(gameModuleLoaders.whoAmI),
  },
  {
    key: "memory-match", title: "Memory Match", tagline: "Find the matching pairs in as few moves as you can.",
    howTo: ["Flip two cards. If they belong together they stay open.", "If not, remember where they were.", "8 pairs. Fewer moves means a higher score."],
    subjects: ["Memory"], maxScore: 100, scored: true, icon: Layers,
    component: lazy(gameModuleLoaders.memoryMatch),
  },
  {
    key: "science-sorter", title: "Science Sorter", tagline: "Sort each item into the right group.",
    howTo: ["An item appears on the card.", "Tap the group it belongs to.", "You see the answer straight away. Each correct item scores 10."],
    subjects: ["Science"], maxScore: 100, scored: true, icon: FlaskConical,
    component: lazy(gameModuleLoaders.scienceSorter),
  },
  {
    key: "charades", title: "Digital Charades", tagline: "Party game for two or more. One person acts, the others guess.",
    howTo: ["Give the device to the person who will act. Everyone else must not see the screen.", "Act out the word without speaking. You have 60 seconds.", "Press Got it when someone guesses, or Pass to skip."],
    subjects: ["Social"], maxScore: 100, scored: false, icon: Users,
    component: lazy(gameModuleLoaders.charades),
  },
  {
    key: "taboo", title: "Taboo Trivia", tagline: "Describe the word without saying the forbidden words.",
    howTo: ["One player reads the card. The others must not see it.", "Describe the top word without using any of the five forbidden words.", "Got it scores 1. If you say a forbidden word, press Buzzed (−1)."],
    subjects: ["Social", "Science", "Geography"], maxScore: 100, scored: false, icon: Ban,
    component: lazy(gameModuleLoaders.taboo),
  },
];

export const gameByKey = (key: string) => GAMES.find((g) => g.key === key);
