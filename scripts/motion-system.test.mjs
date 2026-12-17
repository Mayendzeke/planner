import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const motion = readFileSync(new URL("../src/motion-system.css", import.meta.url), "utf8");
const primitives = readFileSync(new URL("../src/components/MotionPrimitives.tsx", import.meta.url), "utf8");

test("shared motion system exposes all requested effect hooks", () => {
  const hooks = [
    ".ss-motion-tilt", ".ss-motion-number", ".ss-motion-state", ".ss-motion-confetti",
    ".ss-motion-plus", ".ss-motion-icon-swap", ".ss-motion-success", ".ss-motion-avatar-group",
    ".ss-motion-card-stack", ".ss-motion-error", ".ss-motion-clear", ".ss-motion-skeleton",
    ".ss-motion-reveal", ".ss-motion-shimmer", ".ss-motion-organic-shimmer",
    ".ss-motion-dropdown", ".ss-motion-toast", ".ss-motion-like",
    ".ss-motion-learn-more", ".ss-motion-checkbox"
  ];
  for (const hook of hooks) assert.ok(motion.includes(hook), `Missing motion hook: ${hook}`);
});

test("motion system respects reduced-motion preferences", () => {
  assert.match(motion, /prefers-reduced-motion:\s*reduce/);
  assert.match(motion, /animation-duration:\s*\.01ms\s*!important/);
  assert.match(motion, /transition-duration:\s*\.01ms\s*!important/);
});

test("accessible motion primitives expose real interactive semantics", () => {
  for (const name of ["MotionCheckbox", "MotionToast", "MotionDropdown", "MotionLikeButton", "MotionSuccessMark", "MotionConfetti", "MotionNumber"]) {
    assert.ok(primitives.includes(`function ${name}`), `Missing primitive: ${name}`);
  }
  assert.match(primitives, /aria-expanded=\{open\}/);
  assert.match(primitives, /aria-pressed=\{pressed\}/);
  assert.match(primitives, /role=\{tone === "error" \? "alert" : "status"\}/);
  assert.match(primitives, /onChange=\{event => onChange\(event\.currentTarget\.checked\)\}/);
});

const studentApp = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("Student screen integrations remain attached to real learning interactions", () => {
  for (const marker of [
    "ss-motion-reveal",
    "stat-value ss-motion-number",
    "task-check",
    "daily-login-reward-burst",
    "inline-message"
  ]) {
    assert.ok(studentApp.includes(marker), `Missing Student motion integration: ${marker}`);
  }
  assert.match(motion, /\.task-check\.checked/);
  assert.match(motion, /\.daily-login-reward-burst/);
  assert.match(motion, /\.inline-message\[role="status"\]/);
});
