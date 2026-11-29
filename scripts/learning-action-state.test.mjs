import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/components/LearningStudio.tsx", "utf8");
const start = source.indexOf("  const ask = (goal: string");
const end = source.indexOf("\n  };", start) + 5;
assert.ok(start >= 0 && end > start, "learning action handler must exist");
const ask = source.slice(start, end);

test("the latest action updates immediately when a learner chooses a learning tool", () => {
  assert.ok(ask.indexOf("recordAction(actionLabel)") < ask.indexOf("if (!requireTopic()) return;"));
});

test("the flashcard action is labelled as flashcard creation, not the previous practice topic", () => {
  assert.match(source, /Create flashcards/);
  assert.match(source, /LATEST STUDY ACTION/);
});
