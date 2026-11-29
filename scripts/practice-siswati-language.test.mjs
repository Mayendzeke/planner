import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/PracticeRequestBuilder.tsx", "utf8");

test("SiSwati subject requests automatically use SiSwati questions and instructions", () => {
  assert.match(source, /const subjectRequiresSiSwati = \/si\\s\*swati\/i\.test\(subjectName\)/);
  assert.match(source, /const effectiveLanguage = subjectRequiresSiSwati \? "SiSwati" : language/);
  assert.match(source, /language:effectiveLanguage/);
  assert.match(source, /value=\{effectiveLanguage\}/);
  assert.match(source, /disabled=\{subjectRequiresSiSwati\}/);
  assert.match(source, /Lesi sifundvo sisebentisa SiSwati kuyo yonkhe imibuto, timphendvulo nemiyalelo/);
});

test("the SiSwati practice form and saved-request instructions are localised", () => {
  assert.match(source, /Sifundvo/);
  assert.match(source, /Sihloko \(akukaphoqeleki\)/);
  assert.match(source, /Lizinga lebumatima/);
  assert.match(source, /statusLabelSiSwati/);
  assert.match(source, /Tivivinyo loticelile titovela lapha/);
  assert.match(source, /Tivivinyo, imibuto, timphendvulo/);
});
