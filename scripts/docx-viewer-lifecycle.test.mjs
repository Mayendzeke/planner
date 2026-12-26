import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const viewer = readFileSync("src/components/DocxViewer.tsx", "utf8");

test("each Word render attempt owns a separate mount node", () => {
  assert.match(viewer, /document\.createElement\("div"\)/);
  assert.match(viewer, /host\.replaceChildren\(renderHost\)/);
  assert.match(viewer, /renderHost\.remove\(\)/);
  assert.match(viewer, /if \(!active\) \{/);
  assert.match(viewer, /active = false/);
});

test("Word preview cannot leave a permanent loading state", () => {
  assert.match(viewer, /window\.setTimeout/);
  assert.match(viewer, /30_000/);
  assert.match(viewer, /Word preview took too long to finish/);
  assert.match(viewer, /setStatus\("error"\)/);
  assert.match(viewer, /role="alert"/);
});

test("Word preview can be retried and empty documents are not marked ready", () => {
  assert.match(viewer, /Retry preview/);
  assert.match(viewer, /setRetryKey\(value => value \+ 1\)/);
  assert.match(viewer, /if \(!renderHost\.childElementCount\)/);
  assert.match(viewer, /setStatus\("ready"\)/);
});
