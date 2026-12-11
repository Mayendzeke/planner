import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const labs = await readFile(new URL("../src/components/SubjectLabs.tsx", import.meta.url), "utf8");

test("Biology energy pyramid starts inside its slider range with a clear 10 percent model", () => {
  assert.match(labs, /const \[trophic, setTrophic\] = useState\(1000\)/);
  assert.match(labs, /value=\{trophic\} min=\{100\} max=\{10000\}/);
  assert.match(labs, /trophic\*\.1/);
});

test("Microscope objectives use the standard 4x, 10x, 40x and 100x options", () => {
  for (const objective of ["4", "10", "40", "100"]) {
    assert.ok(labs.includes('<option value={' + objective + '}>') || labs.includes('<option value={' + objective + '}>'));
  }
  assert.match(labs, /100× oil immersion/);
});

test("Chemistry reaction rate uses an explicitly disclosed illustrative Q10 model", () => {
  assert.match(labs, /Math\\.pow\\(2, \\(temperature - 20\\) \\/ 10\\)/);
  assert.match(labs, /rate doubles for each 10°C rise/);
});

test("Bridge teaching model compares bending moment demand and capacity in matching N m units", () => {
  assert.match(labs, /const bendingMomentDemand = load \\* 9\\.81 \\* span \\/ 4/);
  assert.match(labs, /const capacity = capacityNm\\[material\\]/);
  assert.match(labs, /bendingMomentDemand<=capacity/);
  assert.doesNotMatch(labs, /strength\\[material\\]\\/span/);
});
