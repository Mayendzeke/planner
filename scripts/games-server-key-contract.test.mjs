import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const mapping=readFileSync(new URL("../src/games/serverGameKeys.ts",import.meta.url),"utf8");
test("client game keys map explicitly to the established Supabase catalogue keys",()=>{for(const pair of ['"target24": "target_24"','"mental-math": "mental_math_sprint"','"sequence-runner": "number_sequence_runner"','"grid-match": "grid_match"','"the-rescue": "the_rescue"','"word-snap": "word_snap"','"context-clues": "context_clues"','"spelling-bee": "spelling_bee"','"time-anchor": "time_anchor"','"who-am-i": "who_am_i"','"memory-match": "memory_match"','"science-sorter": "science_sorter"','"charades": "digital_charades"','"taboo": "taboo_trivia"'])assert.ok(mapping.includes(pair),pair);});
