import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const tsx = readFileSync(new URL("../src/components/StudentAccess.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/auth-neu.css", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");

test("sign in and create account are both on screen, with tabs for phones", () => {
  assert.match(tsx, /className="sa-pane sa-pane-in"/);
  assert.match(tsx, /className="sa-pane sa-pane-up"/);
  assert.match(tsx, /role="tablist"/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) 2px minmax\(0,1fr\)/, "desktop is split into two equal halves");
  assert.match(css, /@media \(max-width:959px\)[\s\S]*\.sa-page\[data-mode="signin"\] \.sa-pane-up/, "tablets and phones show one pane at a time");
});

test("redesigned styles load after shared styles and retain raised desktop panels", () => {
  assert.ok(main.indexOf('import "./auth-neu.css"') > main.indexOf('import "./student-navigation-unified.css"'),
    "the access stylesheet must follow global Student styles");
  assert.match(css, /\.sa-pane\{[^}]*border:1px solid[^}]*box-shadow:/,
    "desktop sign-in and enrolment panels must be visibly raised");
  assert.match(css, /\.sa-page \.sa-steps\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/, "the three registration steps compact on narrow phones");
  assert.match(css, /\.sa-page \.sa-install \.secondary-button\{width:100%;max-width:100%;white-space:normal/, "the install action wraps within the phone footer");
  assert.match(css, /\.sa-page \.sa-tabs \.student-access-action\.active/,
    "mobile selected state must override inherited legacy button styling");
});

test("access tabs support keyboard navigation and a mobile single-panel mode", () => {
  assert.match(tsx, /function handleAccessTabKeyDown/);
  assert.match(tsx, /ArrowLeft.*ArrowRight.*Home.*End/);
  assert.match(tsx, /tabIndex=\{mode === "signin" \? 0 : -1\}/);
  assert.match(tsx, /tabIndex=\{mode === "enrol" \? 0 : -1\}/);
});

test("each form keeps its own Student ID and password and submits in its own mode", () => {
  assert.match(tsx, /onSubmit=\{event => void submit\(event, "signin"\)\}/);
  assert.match(tsx, /void submit\(event, "enrol"\)/);
  assert.match(tsx, /const studentId = mode === "signin" \? signinId : enrolStudentId;/);
  assert.match(tsx, /const password = mode === "signin" \? signinPassword : enrolPassword;/);
});

test("registration is three steps, validated before moving on", () => {
  assert.match(tsx, /function validateStep\(current: 1 \| 2\)/);
  assert.match(tsx, /aria-current=\{step === 1 \? "step" : undefined\}/);
  assert.match(tsx, /if \(step < 3\) \{ event\.preventDefault\(\); continueFromStep\(step as 1 \| 2\); \}/, "Enter never submits the account early");
  assert.match(tsx, /Create student account/);
});

test("accessibility: visible focus, outlines that do not rely on shadow, reduced motion, forced colours", () => {
  assert.match(css, /:focus-visible[^{]*\{outline:3px solid var\(--sa-focus\)/);
  assert.match(css, /--sa-line:#5f7191/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)/);
  assert.match(css, /@media \(forced-colors:active\)/);
  assert.match(tsx, /role="alert"/);
  assert.match(tsx, /aria-pressed=/);
});

test("colours meet the contrast targets stated in the stylesheet header", () => {
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const v = (name) => new RegExp(`--sa-${name}:(#[0-9a-f]{6})`, "i").exec(css)[1];
  assert.ok(ratio(v("text"), v("panel")) >= 7, "body text");
  assert.ok(ratio(v("muted"), v("well")) >= 7, "helper text on inputs");
  assert.ok(ratio(v("ph"), v("well")) >= 4.5, "placeholder text");
  assert.ok(ratio(v("line"), v("well")) >= 3, "field outline");
  assert.ok(ratio(v("line"), v("panel")) >= 3, "button outline");
  assert.ok(ratio(v("ink"), v("violet-2")) >= 4.5, "text on the primary button, darkest end");
  assert.ok(ratio(v("error"), v("panel")) >= 4.5, "error text");
});
