import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const hub=readFileSync(new URL("../src/games/GamesHub.tsx",import.meta.url),"utf8"),css=readFileSync(new URL("../src/games/games.css",import.meta.url),"utf8");
test("all game cards use the same restrained Study Space icon material",()=>{assert.equal((hub.match(/gm-icon-\$\{g\.key\}/g)||[]).length,2);assert.match(css,/\.gm-icon\[class\*="gm-icon-"\]\{[\s\S]*?color:#5D45C8/);assert.match(css,/:root\[data-theme="dark"\] \.gm-icon\[class\*="gm-icon-"\][\s\S]*?color:#C6BCFF/);assert.doesNotMatch(css,/--game-color:#/);});

test("the difficulty selector fits narrow 320px screens without overflowing its toolbar",()=>{assert.match(css,/@media\(max-width:360px\)\{\.gm-band\{width:100%;min-width:0;flex-direction:column;align-items:stretch\}\.gm-band select\{width:100%;min-width:0;max-width:100%;box-sizing:border-box\}\}/);});
