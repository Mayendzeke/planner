// Study Space games engine: pure, dependency-free logic so it can be tested with `node --test`.
// Nothing here touches the network, storage, the DOM, or the learner's identity.

export const BANDS = ["junior", "middle", "senior"];
export const bandRank = (band) => BANDS.indexOf(band);

/* ---------- random helpers (seedable, so daily challenges are the same for everyone) ---------- */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function dailySeed(date = new Date()) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/* ---------- age band ---------- */

/** under 11 = junior, 11 to 14 = middle, 15 and over = senior. Falls back to grade, then to institution type. */
export function bandFromProfile(profile) {
  const dob = profile && profile.dateOfBirth;
  if (dob && /^\d{4}-\d{2}-\d{2}/.test(dob)) {
    const born = new Date(dob.slice(0, 10) + "T00:00:00");
    const now = new Date();
    let age = now.getFullYear() - born.getFullYear();
    const m = now.getMonth() - born.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < born.getDate())) age--;
    if (age >= 5 && age < 100) return age < 11 ? "junior" : age < 15 ? "middle" : "senior";
  }
  const text = [profile && profile.level, profile && profile.qualificationLevel, profile && profile.institutionType]
    .map((v) => String(v || ""))
    .join(" ")
    .toLowerCase();
  if (/(universit|college|tertiary|diploma|degree|bachelor)/.test(text)) return "senior";
  const grade = /(\d{1,2})/.exec(String((profile && profile.grade) || ""));
  if (grade) {
    const g = Number(grade[1]);
    return g <= 5 ? "junior" : g <= 9 ? "middle" : "senior";
  }
  return "middle";
}

/* ---------- Target 24 ---------- */

export const TARGET_CONFIG = {
  junior: { count: 3, max: 6, target: 10, ops: ["+", "-", "×"], allowNegative: false, allowFractions: false },
  middle: { count: 4, max: 9, target: 24, ops: ["+", "-", "×", "÷"], allowNegative: true, allowFractions: true },
  senior: { count: 4, max: 13, target: 24, ops: ["+", "-", "×", "÷"], allowNegative: true, allowFractions: true },
};

export function applyOp(a, b, op, cfg) {
  let r;
  if (op === "+") r = a + b;
  else if (op === "-") r = a - b;
  else if (op === "×") r = a * b;
  else if (op === "÷") {
    if (Math.abs(b) < 1e-9) return null;
    r = a / b;
  } else return null;
  if (!cfg.allowNegative && r < 0) return null;
  if (!cfg.allowFractions && !Number.isInteger(r)) return null;
  return r;
}

export function solveTarget(numbers, cfg) {
  const go = (items) => {
    if (items.length === 1) return Math.abs(items[0].v - cfg.target) < 1e-6 ? items[0].e : null;
    for (let i = 0; i < items.length; i++) {
      for (let j = 0; j < items.length; j++) {
        if (i === j) continue;
        const rest = items.filter((_, k) => k !== i && k !== j);
        for (const op of cfg.ops) {
          if ((op === "+" || op === "×") && i > j) continue;
          const r = applyOp(items[i].v, items[j].v, op, cfg);
          if (r === null) continue;
          const found = go([...rest, { v: r, e: "(" + items[i].e + " " + op + " " + items[j].e + ")" }]);
          if (found) return found;
        }
      }
    }
    return null;
  };
  return go(numbers.map((n) => ({ v: n, e: String(n) })));
}

export function generateTargetPuzzle(rng, band) {
  const cfg = TARGET_CONFIG[band];
  for (let tries = 0; tries < 5000; tries++) {
    const numbers = Array.from({ length: cfg.count }, () => randInt(rng, 1, cfg.max));
    const solution = solveTarget(numbers, cfg);
    if (solution) return { numbers, target: cfg.target, solution, cfg };
  }
  throw new Error("Could not generate a solvable puzzle");
}

export function formatValue(v) {
  if (Number.isInteger(v)) return String(v);
  for (let d = 2; d <= 12; d++) {
    const n = v * d;
    if (Math.abs(n - Math.round(n)) < 1e-6) return Math.round(n) + "/" + d;
  }
  return v.toFixed(2);
}

/* ---------- Mental Math Sprint ---------- */

const MINUS = "\u2212";
const q = (prompt, answer) => ({ prompt, answer });

const MATH_GENERATORS = {
  junior: [
    [
      (r) => { const a = randInt(r, 1, 12), b = randInt(r, 1, 20 - a); return q(a + " + " + b, a + b); },
      (r) => { const a = randInt(r, 6, 20), b = randInt(r, 1, a - 1); return q(a + " " + MINUS + " " + b, a - b); },
    ],
    [
      (r) => { const a = randInt(r, 10, 30), b = randInt(r, 5, 20); return q(a + " + " + b, a + b); },
      (r) => { const a = randInt(r, 20, 50), b = randInt(r, 1, 19); return q(a + " " + MINUS + " " + b, a - b); },
      (r) => { const k = pick(r, [2, 5, 10]), n = randInt(r, 1, 10); return q(n + " × " + k, n * k); },
    ],
    [
      (r) => { const a = randInt(r, 20, 60), b = randInt(r, 10, 39); return q(a + " + " + b, a + b); },
      (r) => { const a = randInt(r, 40, 100), b = randInt(r, 10, 39); return q(a + " " + MINUS + " " + b, a - b); },
      (r) => { const k = pick(r, [3, 4]), n = randInt(r, 2, 10); return q(n + " × " + k, n * k); },
      (r) => { const k = pick(r, [2, 3, 4, 5]), n = randInt(r, 2, 10); return q(k * n + " ÷ " + k, n); },
    ],
  ],
  middle: [
    [
      (r) => { const a = randInt(r, 100, 500), b = randInt(r, 50, 400); return q(a + " + " + b, a + b); },
      (r) => { const a = randInt(r, 300, 900), b = randInt(r, 50, 299); return q(a + " " + MINUS + " " + b, a - b); },
      (r) => { const a = randInt(r, 2, 12), b = randInt(r, 2, 12); return q(a + " × " + b, a * b); },
    ],
    [
      (r) => { const a = randInt(r, 6, 12), b = randInt(r, 6, 12); return q(a + " × " + b, a * b); },
      (r) => { const a = randInt(r, 3, 12), b = randInt(r, 3, 12); return q(a * b + " ÷ " + a, b); },
      (r) => { const p = pick(r, [10, 20, 25, 50]), base = 20 * randInt(r, 1, 20); return q(p + "% of " + base, (base * p) / 100); },
    ],
    [
      (r) => { const a = randInt(r, 3, 12), b = randInt(r, 3, 12), c = randInt(r, 2, 30); return q(a + " × " + b + " + " + c, a * b + c); },
      (r) => { const a = randInt(r, 4, 12), b = randInt(r, 4, 12), c = randInt(r, 2, a * b - 1); return q(a + " × " + b + " " + MINUS + " " + c, a * b - c); },
      (r) => { const den = pick(r, [2, 3, 4, 5]), num = randInt(r, 1, den - 1), base = den * randInt(r, 2, 12); return q(num + "/" + den + " of " + base, (base / den) * num); },
    ],
  ],
  senior: [
    [
      (r) => { const p = pick(r, [5, 15, 30, 75]), base = 20 * randInt(r, 1, 20); return q(p + "% of " + base, (base * p) / 100); },
      (r) => { const n = randInt(r, 2, 15); return q(n + "²", n * n); },
      (r) => { const a = randInt(r, 11, 19), b = randInt(r, 3, 9); return q(a + " × " + b, a * b); },
    ],
    [
      (r) => { const a = randInt(r, 2, 9), b = randInt(r, 2, 9), c = randInt(r, 2, 9); return q(a + " + " + b + " × " + c, a + b * c); },
      (r) => { const a = randInt(r, 2, 15), b = randInt(r, a + 1, 30); return q(MINUS + a + " + " + b, b - a); },
      (r) => { const a = randInt(r, 12, 29), b = randInt(r, 3, 9), c = randInt(r, 5, 60); return q(a + " × " + b + " + " + c, a * b + c); },
    ],
    [
      (r) => { const x = randInt(r, 2, 12), a = randInt(r, 2, 9), b = randInt(r, 1, 20); return q("Solve for x: " + a + "x + " + b + " = " + (a * x + b), x); },
      (r) => { const n = randInt(r, 2, 15); return q("√" + n * n, n); },
      (r) => { const n = randInt(r, 2, 6); return q(n + "³", n * n * n); },
    ],
  ],
};

export function generateMathQuestion(rng, band, step = 0) {
  const tier = Math.min(2, Math.floor(step / 5));
  return pick(rng, MATH_GENERATORS[band][tier])(rng);
}

export function parseIntegerAnswer(text) {
  const cleaned = String(text).replace(/\u2212/g, "-").trim();
  if (!/^-?\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

/* ---------- Number Sequence Runner ---------- */

export function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
}
export const isSquare = (n) => n > 0 && Number.isInteger(Math.sqrt(n));

function threeOptions(rng, correct, candidate, ok) {
  const set = new Set([correct]);
  for (let guard = 0; set.size < 3 && guard < 400; guard++) {
    const c = candidate();
    if (c !== correct && ok(c)) set.add(c);
  }
  if (set.size < 3) return null;
  const values = shuffle(rng, [...set]);
  return { values, correctIndex: values.indexOf(correct) };
}

const SEQUENCE_KINDS = {
  junior: ["multiple", "next"],
  middle: ["multiple", "factor", "prime", "next", "geom"],
  senior: ["prime", "square", "fib", "squareSeq", "solve", "geom"],
};

export function generateSequenceRound(rng, band) {
  for (let tries = 0; tries < 200; tries++) {
    const kind = pick(rng, SEQUENCE_KINDS[band]);
    let round = null;
    if (kind === "multiple") {
      const k = pick(rng, band === "junior" ? [2, 5, 10] : [3, 4, 6, 7, 8, 9]);
      const correct = k * randInt(rng, 2, Math.floor(60 / k));
      const o = threeOptions(rng, correct, () => randInt(rng, 2, 60), (c) => c % k !== 0);
      if (o) round = { kind, param: k, prompt: "Which number is a multiple of " + k + "?", ...o };
    } else if (kind === "next") {
      const d = pick(rng, band === "junior" ? [2, 3, 5, 10] : [3, 4, 6, 7, 9]);
      const a = randInt(rng, 1, 20);
      const seq = [a, a + d, a + 2 * d, a + 3 * d];
      const correct = a + 4 * d;
      const o = threeOptions(rng, correct, () => correct + randInt(rng, -4, 4), (c) => c > 0);
      if (o) round = { kind, param: d, expected: correct, prompt: "What comes next?  " + seq.join(", ") + ", ?", ...o };
    } else if (kind === "geom") {
      const ratio = pick(rng, [2, 3]);
      const a = randInt(rng, 1, 4);
      const seq = [a, a * ratio, a * ratio ** 2, a * ratio ** 3];
      const correct = a * ratio ** 4;
      const o = threeOptions(rng, correct, () => correct + pick(rng, [-ratio, ratio, -1, 1, a, -a]), (c) => c > 0);
      if (o) round = { kind, param: ratio, expected: correct, prompt: "What comes next?  " + seq.join(", ") + ", ?", ...o };
    } else if (kind === "factor") {
      const n = pick(rng, [12, 18, 20, 24, 28, 30, 36, 40, 42, 45, 48, 54, 56, 60]);
      const factors = [];
      for (let f = 2; f < n; f++) if (n % f === 0) factors.push(f);
      const correct = pick(rng, factors);
      const o = threeOptions(rng, correct, () => randInt(rng, 2, n - 1), (c) => n % c !== 0);
      if (o) round = { kind, param: n, prompt: "Which number is a factor of " + n + "?", ...o };
    } else if (kind === "prime") {
      const limit = band === "senior" ? 100 : 50;
      const primes = [];
      for (let n = 2; n <= limit; n++) if (isPrime(n)) primes.push(n);
      const correct = pick(rng, primes);
      const o = threeOptions(rng, correct, () => randInt(rng, 4, limit), (c) => !isPrime(c));
      if (o) round = { kind, param: limit, prompt: "Which number is prime?", ...o };
    } else if (kind === "square") {
      const correct = randInt(rng, 2, 14) ** 2;
      const o = threeOptions(rng, correct, () => randInt(rng, 5, 200), (c) => !isSquare(c));
      if (o) round = { kind, param: 0, prompt: "Which number is a perfect square?", ...o };
    } else if (kind === "fib") {
      const a = randInt(rng, 1, 4), b = randInt(rng, 1, 5);
      const seq = [a, b];
      while (seq.length < 5) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      const correct = seq[4] + seq[3];
      const o = threeOptions(rng, correct, () => correct + randInt(rng, -5, 5), (c) => c > 0);
      if (o) round = { kind, param: 0, expected: correct, prompt: "Each number is the sum of the two before it. What comes next?  " + seq.join(", ") + ", ?", ...o };
    } else if (kind === "squareSeq") {
      const n = randInt(rng, 1, 6);
      const seq = [n * n, (n + 1) ** 2, (n + 2) ** 2, (n + 3) ** 2];
      const correct = (n + 4) ** 2;
      const o = threeOptions(rng, correct, () => correct + randInt(rng, -6, 6), (c) => c > 0);
      if (o) round = { kind, param: n, expected: correct, prompt: "What comes next?  " + seq.join(", ") + ", ?", ...o };
    } else if (kind === "solve") {
      const x = randInt(rng, 2, 12), a = randInt(rng, 2, 9), b = randInt(rng, 1, 20);
      const o = threeOptions(rng, x, () => x + randInt(rng, -3, 3), (c) => c > 0);
      if (o) round = { kind, param: 0, expected: x, prompt: "Solve for x:  " + a + "x + " + b + " = " + (a * x + b), ...o };
    }
    if (round) return round;
  }
  throw new Error("Could not generate a sequence round");
}

/* ---------- Grid Match (Sudoku) ---------- */

export const boxShape = (n) => (n === 4 ? [2, 2] : [3, 3]);

function makeMasks(cells, n) {
  const [bh, bw] = boxShape(n);
  const boxOf = (r, c) => Math.floor(r / bh) * (n / bw) + Math.floor(c / bw);
  const row = new Array(n).fill(0), col = new Array(n).fill(0), box = new Array(n).fill(0);
  for (let i = 0; i < n * n; i++) {
    const v = cells[i];
    if (!v) continue;
    const r = Math.floor(i / n), c = i % n, bit = 1 << (v - 1);
    if ((row[r] | col[c] | box[boxOf(r, c)]) & bit) return null;
    row[r] |= bit; col[c] |= bit; box[boxOf(r, c)] |= bit;
  }
  return { row, col, box, boxOf };
}

const bits = (x) => { let c = 0; while (x) { x &= x - 1; c++; } return c; };

export function countSolutions(cells, n, limit = 2) {
  const grid = cells.slice();
  const masks = makeMasks(grid, n);
  if (!masks) return 0;
  const { row, col, box, boxOf } = masks;
  const full = (1 << n) - 1;
  let count = 0;
  const solve = () => {
    let best = -1, bestMask = 0, bestCount = 99;
    for (let i = 0; i < n * n; i++) {
      if (grid[i]) continue;
      const r = Math.floor(i / n), c = i % n;
      const mask = full & ~(row[r] | col[c] | box[boxOf(r, c)]);
      const pc = bits(mask);
      if (pc < bestCount) { best = i; bestMask = mask; bestCount = pc; if (pc <= 1) break; }
    }
    if (best === -1) { count++; return; }
    if (bestCount === 0) return;
    const r = Math.floor(best / n), c = best % n, b = boxOf(r, c);
    for (let d = 0; d < n; d++) {
      const bit = 1 << d;
      if (!(bestMask & bit)) continue;
      grid[best] = d + 1; row[r] |= bit; col[c] |= bit; box[b] |= bit;
      solve();
      grid[best] = 0; row[r] &= ~bit; col[c] &= ~bit; box[b] &= ~bit;
      if (count >= limit) return;
    }
  };
  solve();
  return count;
}

function fillGrid(rng, n) {
  const grid = new Array(n * n).fill(0);
  const { row, col, box, boxOf } = makeMasks(grid, n);
  const go = (i) => {
    if (i === n * n) return true;
    const r = Math.floor(i / n), c = i % n, b = boxOf(r, c);
    for (const d of shuffle(rng, [...Array(n).keys()])) {
      const bit = 1 << d;
      if ((row[r] | col[c] | box[b]) & bit) continue;
      grid[i] = d + 1; row[r] |= bit; col[c] |= bit; box[b] |= bit;
      if (go(i + 1)) return true;
      grid[i] = 0; row[r] &= ~bit; col[c] &= ~bit; box[b] &= ~bit;
    }
    return false;
  };
  go(0);
  return grid;
}

export function generateSudoku(rng, n, clues) {
  const solution = fillGrid(rng, n);
  const puzzle = solution.slice();
  let filled = n * n;
  for (const idx of shuffle(rng, [...Array(n * n).keys()])) {
    if (filled <= clues) break;
    const keep = puzzle[idx];
    puzzle[idx] = 0;
    if (countSolutions(puzzle, n, 2) === 1) filled--;
    else puzzle[idx] = keep;
  }
  return { size: n, puzzle, solution };
}

/* ---------- words ---------- */

export function canBuild(word, letters) {
  const pool = {};
  for (const ch of letters) pool[ch] = (pool[ch] || 0) + 1;
  for (const ch of word) {
    if (!pool[ch]) return false;
    pool[ch]--;
  }
  return true;
}

export function validWordsFor(letters, dictionary, minLength = 3) {
  return [...new Set(dictionary.filter((w) => w.length >= minLength && canBuild(w, letters)))].sort();
}

export const snapPoints = (word) => (word.length <= 3 ? 1 : word.length === 4 ? 2 : word.length === 5 ? 4 : word.length === 6 ? 6 : 10);

export function normalizeAnswer(text) {
  return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
}

export function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** Exact match, or one typo allowed when the expected answer is long enough (6+ letters). */
export function matchesAnswer(input, accepted) {
  const guess = normalizeAnswer(input);
  if (!guess) return false;
  return accepted.some((a) => {
    const target = normalizeAnswer(a);
    return guess === target || (target.length >= 6 && levenshtein(guess, target) <= 1);
  });
}

/* ---------- Time Anchor ---------- */

export function timelinePoints(diffYears) {
  const d = Math.abs(diffYears);
  return d === 0 ? 20 : d <= 2 ? 16 : d <= 5 ? 12 : d <= 10 ? 8 : d <= 25 ? 4 : 0;
}
export const TIMELINE_RANGE = { junior: [1880, 2030], middle: [1700, 2030], senior: [1400, 2030] };

/* ---------- Memory Match ---------- */

export const memoryScore = (moves, pairs) => Math.max(10, 100 - 4 * Math.max(0, moves - pairs));
