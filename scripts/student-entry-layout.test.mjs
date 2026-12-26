import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Student Sign In and Create Account remain equal, side-by-side entry choices", () => {
  const access = read("src/components/StudentAccess.tsx");
  const styles = read("src/student-entry-finish.css");
  const main = read("src/main.tsx");

  assert.match(access, /className="student-access-actions"/);
  assert.match(access, /<strong>Sign in<\/strong>/);
  assert.match(access, /<strong>Create account<\/strong>/);
  assert.match(styles, /\.student-access-actions[\s\S]*grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(styles, /@media\(max-width:360px\)/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.ok(main.indexOf('import "./student-entry-finish.css"') > main.indexOf('import "./auth-experience.css"'));
});
