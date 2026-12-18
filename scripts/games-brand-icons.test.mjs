import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const hub=readFileSync(new URL("../src/games/GamesHub.tsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/games/games.css",import.meta.url),"utf8");
test("each game card receives its own icon colour token rather than a single generic tint",()=>{assert.equal((hub.match(/gm-icon-\$\{g\.key\}/g)||[]).length,2);for(const key of ["target24","mental-math","sequence-runner","grid-match","the-rescue","word-snap","context-clues","spelling-bee","time-anchor","who-am-i","memory-match","science-sorter","charades","taboo"])assert.ok(css.includes(".gm-icon-"+key),key);});

test("the difficulty selector fits narrow 320px screens without overflowing its toolbar",()=>{assert.match(css,/@media\(max-width:360px\)\{\.gm-band\{width:100%;min-width:0;flex-direction:column;align-items:stretch\}\.gm-band select\{width:100%;min-width:0;max-width:100%;box-sizing:border-box\}\}/);});
