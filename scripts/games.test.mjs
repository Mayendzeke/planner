import assert from "node:assert/strict";
import test from "node:test";
import * as E from "../src/games/engine.js";
import * as C from "../src/games/content.js";

const BANDS = E.BANDS;

test("seeded random is deterministic and shuffle keeps every item", () => {
  const a = E.mulberry32(42), b = E.mulberry32(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  const list = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepEqual([...E.shuffle(E.mulberry32(1), list)].sort(), list);
  assert.equal(E.dailySeed(new Date(2026, 11, 5)), 20261205);
});

test("age band follows date of birth, then grade, then institution", () => {
  const year = new Date().getFullYear();
  assert.equal(E.bandFromProfile({ dateOfBirth: `${year - 9}-01-01` }), "junior");
  assert.equal(E.bandFromProfile({ dateOfBirth: `${year - 12}-01-01` }), "middle");
  assert.equal(E.bandFromProfile({ dateOfBirth: `${year - 17}-01-01` }), "senior");
  assert.equal(E.bandFromProfile({ grade: "Grade 4" }), "junior");
  assert.equal(E.bandFromProfile({ grade: "Grade 8" }), "middle");
  assert.equal(E.bandFromProfile({ grade: "Grade 11" }), "senior");
  assert.equal(E.bandFromProfile({ institutionType: "University" }), "senior");
  assert.equal(E.bandFromProfile(null), "middle");
});

test("Target 24: every generated puzzle is solvable and the solver is correct", () => {
  assert.ok(E.solveTarget([4, 7, 8, 8], E.TARGET_CONFIG.middle));
  assert.equal(E.solveTarget([1, 1, 1, 1], E.TARGET_CONFIG.middle), null);
  for (const band of BANDS) {
    const rng = E.mulberry32(7);
    for (let i = 0; i < 40; i++) {
      const p = E.generateTargetPuzzle(rng, band);
      assert.equal(p.numbers.length, E.TARGET_CONFIG[band].count);
      assert.ok(E.solveTarget(p.numbers, p.cfg), `unsolvable ${p.numbers}`);
    }
  }
  const junior = E.TARGET_CONFIG.junior;
  assert.equal(E.applyOp(2, 5, "-", junior), null, "no negatives for juniors");
  assert.equal(E.applyOp(7, 2, "÷", junior), null, "no fractions for juniors");
  assert.equal(E.applyOp(7, 0, "÷", E.TARGET_CONFIG.middle), null);
  assert.equal(E.formatValue(2.5), "5/2");
});

test("Mental math: answers are integers and match the prompt", () => {
  for (const band of BANDS) {
    const rng = E.mulberry32(11);
    for (let step = 0; step < 15; step++) {
      for (let i = 0; i < 40; i++) {
        const q = E.generateMathQuestion(rng, band, step);
        assert.ok(Number.isInteger(q.answer), `${q.prompt} -> ${q.answer}`);
        if (band === "junior") assert.ok(q.answer >= 0 && q.answer <= 100, q.prompt);
        const simple = /^(\d+) ([+×÷−]) (\d+)$/.exec(q.prompt);
        if (simple) {
          const [, a, op, b] = simple;
          const expected = op === "+" ? +a + +b : op === "×" ? a * b : op === "÷" ? a / b : a - b;
          assert.equal(q.answer, expected, q.prompt);
        }
      }
    }
  }
  assert.equal(E.parseIntegerAnswer("\u221212"), -12);
  assert.equal(E.parseIntegerAnswer("12.5"), null);
  assert.equal(E.parseIntegerAnswer("abc"), null);
});

test("Number sequence runner: exactly one correct option every time", () => {
  for (const band of BANDS) {
    const rng = E.mulberry32(99);
    for (let i = 0; i < 300; i++) {
      const r = E.generateSequenceRound(rng, band);
      assert.equal(r.values.length, 3);
      assert.equal(new Set(r.values).size, 3, "options must be distinct");
      const correct = r.values[r.correctIndex];
      if (r.kind === "multiple") assert.deepEqual(r.values.filter((v) => v % r.param === 0), [correct]);
      else if (r.kind === "factor") assert.deepEqual(r.values.filter((v) => r.param % v === 0), [correct]);
      else if (r.kind === "prime") assert.deepEqual(r.values.filter(E.isPrime), [correct]);
      else if (r.kind === "square") assert.deepEqual(r.values.filter(E.isSquare), [correct]);
      else assert.equal(correct, r.expected);
    }
  }
});

test("Grid Match: puzzles have exactly one solution and a valid full solution", () => {
  for (const [n, clues, seeds] of [[4, 8, 6], [9, 40, 2], [9, 32, 1]]) {
    for (let s = 1; s <= seeds; s++) {
      const g = E.generateSudoku(E.mulberry32(s), n, clues);
      assert.equal(E.countSolutions(g.puzzle, n, 2), 1, `n=${n} seed=${s}`);
      assert.equal(E.countSolutions(g.solution, n, 2), 1);
      g.puzzle.forEach((v, i) => { if (v) assert.equal(v, g.solution[i]); });
      assert.ok(g.puzzle.filter(Boolean).length >= clues);
    }
  }
  assert.equal(E.countSolutions([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4, 2), 0, "conflicting grid has no solution");
});

test("Word helpers", () => {
  assert.ok(E.canBuild("tea", "teacher"));
  assert.ok(!E.canBuild("teas", "teacher"));
  assert.ok(!E.canBuild("eee", "teacher"), "letters can only be used as often as they appear");
  assert.equal(E.snapPoints("cat"), 1);
  assert.equal(E.snapPoints("teacher"), 10);
  assert.ok(E.matchesAnswer("nelson mandela", ["Nelson Mandela"]));
  assert.ok(E.matchesAnswer("Mandella", ["Mandela"]), "one typo allowed for long answers");
  assert.ok(!E.matchesAnswer("Curi", ["Curie"]), "short names must be exact");
  assert.ok(!E.matchesAnswer("", ["Curie"]));
});

test("Word Snap: every base word has enough valid words and uses seven letters", () => {
  for (const base of C.SNAP_BASES) {
    assert.equal(base.length, 7, base);
    assert.ok(E.validWordsFor(base, C.DICTIONARY).length >= 8, `${base} has too few words`);
  }
  assert.ok(C.DICTIONARY.every((w) => /^[a-z]+$/.test(w)), "dictionary must be lowercase letters only");
});

test("Time Anchor scoring and ranges", () => {
  assert.equal(E.timelinePoints(0), 20);
  assert.equal(E.timelinePoints(-2), 16);
  assert.equal(E.timelinePoints(5), 12);
  assert.equal(E.timelinePoints(40), 0);
  for (const band of BANDS) {
    const [min, max] = E.TIMELINE_RANGE[band];
    const events = C.TIME_EVENTS.filter((e) => E.bandRank(e.band) <= E.bandRank(band) && e.year >= min && e.year <= max);
    assert.ok(events.length >= 6, `${band} needs 6 events`);
  }
});

test("Memory score is bounded", () => {
  assert.equal(E.memoryScore(8, 8), 100);
  assert.equal(E.memoryScore(100, 8), 10);
});

test("Content integrity", () => {
  for (const band of BANDS) {
    assert.ok(C.HANGMAN_WORDS[band].length >= 8, "need at least 8 words for spelling bee");
    for (const { w, hint } of C.HANGMAN_WORDS[band]) { assert.match(w, /^[a-z]+$/); assert.ok(hint.length > 5); }
    assert.ok(C.CONTEXT_CLUES[band].length >= 6);
    for (const c of C.CONTEXT_CLUES[band]) {
      assert.ok(c.s.includes("____"));
      assert.equal(c.o.length, 4);
      assert.equal(new Set(c.o).size, 4);
      assert.ok(c.o.includes(c.a));
    }
    assert.ok(C.WHO_AM_I.filter((f) => E.bandRank(f.band) <= E.bandRank(band)).length >= 5);
    assert.ok(C.MEMORY_DECKS.filter((d) => d.band === band).length >= 1);
    assert.ok(C.SORTER_ROUNDS.filter((r) => E.bandRank(r.band) <= E.bandRank(band)).length >= 1);
  }
  assert.equal(new Set(C.TIME_EVENTS.map((e) => e.id)).size, C.TIME_EVENTS.length);
  for (const f of C.WHO_AM_I) { assert.equal(f.clues.length, 5); assert.ok(f.accept.length >= 1); }
  for (const d of C.MEMORY_DECKS) {
    assert.ok(d.pairs.length >= 8);
    const flat = d.pairs.flat();
    assert.equal(new Set(flat).size, flat.length, `${d.id} has duplicate cards`);
  }
  for (const r of C.SORTER_ROUNDS) {
    const items = r.categories.flatMap((c) => c.items);
    assert.equal(new Set(items).size, items.length, `${r.id} has an item in two groups`);
    assert.ok(r.categories.length >= 2 && items.length >= 8);
  }
  for (const t of C.TABOO_CARDS) {
    assert.equal(t.forbidden.length, 5);
    assert.ok(!t.forbidden.map((x) => x.toLowerCase()).includes(t.target.toLowerCase()));
  }
  assert.equal(new Set(C.CHARADES_PROMPTS).size, C.CHARADES_PROMPTS.length);
});
