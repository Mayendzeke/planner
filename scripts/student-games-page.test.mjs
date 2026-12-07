import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../src/App.tsx",import.meta.url),"utf8"),hub=readFileSync(new URL("../src/games/GamesHub.tsx",import.meta.url),"utf8");
test("Games is a first-class page routed to local-first practice hub",()=>{assert.match(app,/\{ name: "Games", icon: Gamepad2 \}/);assert.match(app,/page==="Games"&&<GamesHub profile=\{profile\}\/>/);assert.match(app,/page==="My Level & Badges"&&<StudentGamificationPage\/>/);});
test("practice hub exposes all games without educator-review blocker or reward queue",()=>{assert.match(hub,/GAMES\.filter/);assert.doesNotMatch(hub,/from "\.\/queue"|pendingResultCount|startGameSync/);assert.match(hub,/All 14 games are available offline/);});
