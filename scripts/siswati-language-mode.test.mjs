import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const chat = readFileSync("src/components/MiaChat.tsx", "utf8");

test("MIΛ detects SiSwati activity and applies SiSwati chat language mode", () => {
  assert.match(chat, /function isSiSwatiActivity/);
  assert.match(chat, /const nextSiswatiMode = isSiSwatiActivity\(value\) \? true : explicitlySwitchesToEnglish \? false : siswatiMode/);
  assert.match(chat, /data\.learningLanguage === "SiSwati"/);
  assert.match(chat, /learningLanguage: nextSiswatiMode \? "SiSwati" : undefined/);
  assert.match(chat, /const nextSiswatiMode = isSiSwatiActivity\(value\) \? true : explicitlySwitchesToEnglish \? false : siswatiMode/);
  assert.match(chat, /setSiswatiMode\(false\)/);
  assert.match(chat, /Buyela ekhasini lebelivuliwe/);
  assert.match(chat, /Bhalela MIΛ ngaloko lokufundzako/);
  assert.match(chat, /Ungabelani ngemininingwane yemuntfu/);
});
