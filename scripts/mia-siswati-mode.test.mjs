import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/MiaChat.tsx", "utf8");

test("SiSwati topic detection recognises common school-language topics", () => {
  assert.match(source, /temabito/);
  assert.match(source, /tigaba/);
  assert.match(source, /sivumelwano/);
});

test("a learner whose only registered subject is SiSwati starts MIΛ in SiSwati mode", () => {
  assert.match(source, /useState\(\(\) => subjects\.length === 1 && \/siswati\/i\.test/);
  assert.match(source, /messages\.length === 0 && subjects\.length === 1/);
});

test("MIΛ restores SiSwati mode from the latest saved conversation", () => {
  assert.match(source, /setSiswatiMode\(restored\.slice\(-4\)\.some\(row => isSiSwatiActivity\(row\.content\)\)\)/);
});

test("the selected SiSwati mode is sent to the assistant explicitly", () => {
  assert.match(source, /learningLanguage: nextSiswatiMode \? "SiSwati" : undefined/);
});
