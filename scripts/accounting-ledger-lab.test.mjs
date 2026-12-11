import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const accounting = await readFile(new URL("../src/components/AccountingLedgerLab.tsx", import.meta.url), "utf8");
const subjectLabs = await readFile(new URL("../src/components/SubjectLabs.tsx", import.meta.url), "utf8");
const sync = await readFile(new URL("../src/lib/labActivitySync.ts", import.meta.url), "utf8");

test("Accounting Lab exposes journal, ledgers, trial balance, correction, bank and statements workflows", () => {
  for (const label of ["Journal", "Ledgers", "Trial balance", "Error correction", "Bank reconciliation", "Statements"]) {
    assert.ok(accounting.includes('label: "' + label + '"'));
  }
  assert.match(subjectLabs, /AccountingLedgerLab studentId=/);
  assert.ok(accounting.includes("Correction narration"));
  assert.ok(accounting.includes("Post correcting entry"));
});

test("Accounting workspace computes ledger balances and financial statements from posted double entries", () => {
  assert.match(accounting, /const net = row\.debit - row\.credit/);
  assert.match(accounting, /const profit = revenue - expenses/);
  assert.match(accounting, /const closingEquity = capital - drawings \+ profit/);
  assert.match(accounting, /account\.name === "Suspense account"/);
  assert.match(accounting, /const adjustedBank = bankStatementBalance \+ depositsInTransit - unpresentedCheques \+ bankErrorAdjustment/);
  assert.match(accounting, /const bankReconciliationStarted = entries\.length > 0/);
});

test("Accounting practice persists per learner and syncs only as formative Lab practice", () => {
  assert.match(accounting, /saveLabActivityAttempt/);
  assert.match(accounting, /listLabActivityAttempts/);
  assert.match(accounting, /syncLabPracticeRecord/);
  assert.match(accounting, /assessmentType: "personal_practice"/);
  assert.match(sync, /assessment_type: record\.assessmentType/);
  assert.match(accounting, /separate from official assessment marks/);
});
