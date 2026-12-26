import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const shared = read("src/student-navigation-unified.css");
const main = read("src/main.tsx");
const mia = read("src/components/MiaChat.tsx");
const app = read("src/App.tsx");

test("one shared Student system sidebar style layer is loaded on normal pages and MIΛ", () => {
  assert.ok(main.indexOf('import "./student-navigation-unified.css";') > main.indexOf('import "./student-entry-finish.css";'));
  assert.ok(mia.indexOf('import "../student-navigation-unified.css";') > mia.indexOf('import "./MiaReadabilityFinish.css";'));
  assert.match(app, /className=\{["']app-shell["'][\s\S]*?app-shell-mia/);
  assert.match(shared, /\.app-shell > #student-navigation-drawer/);
  assert.doesNotMatch(shared, /\.app-shell:not\(\.app-shell-mia\)/);
});

test("the logo collapse control has consistent raised hover, press and keyboard feedback", () => {
  for (const selector of [
    "#student-navigation-drawer .desktop-sidebar-toggle",
    "#student-navigation-drawer .desktop-sidebar-toggle:hover",
    "#student-navigation-drawer .desktop-sidebar-toggle:active",
    "#student-navigation-drawer .desktop-sidebar-toggle:focus-visible",
    "#student-navigation-drawer .sidebar-panel-icon.is-expanded",
  ]) assert.ok(shared.includes(selector), "Missing shared collapse-control state: " + selector);
  assert.match(shared, /translateY\(-2px\) scale\(1\.035\)/);
  assert.match(shared, /rotate\(180deg\)/);
});

test("expanded and collapsed navigation items use the same active, hover, focus and pressed language", () => {
  for (const selector of [
    "#student-navigation-drawer .nav-item:hover:not(:disabled)",
    "#student-navigation-drawer .nav-item.active",
    "#student-navigation-drawer .nav-item:active:not(:disabled)",
    "#student-navigation-drawer .nav-item:focus-visible",
    ".app-shell-sidebar-collapsed > #student-navigation-drawer .nav-item",
    ".app-shell-sidebar-collapsed > #student-navigation-drawer .nav-item:hover:not(:disabled)",
    ".app-shell-sidebar-collapsed > #student-navigation-drawer .nav-item.active",
  ]) assert.ok(shared.includes(selector), "Missing shared navigation state: " + selector);
  assert.match(shared, /width: 46px !important/);
  assert.match(shared, /height: 46px !important/);
  assert.match(shared, /grid-template-columns: minmax\(0,76px\) minmax\(0,1fr\)/);
});

test("shared mobile navigation keeps the More drawer off-canvas when closed and raised when open", () => {
  assert.match(shared, /\.app-shell > #student-navigation-drawer\.glass-panel\s*\{[\s\S]*?transform: translate3d\(-105%,0,0\) !important/);
  assert.match(shared, /\.app-shell > #student-navigation-drawer\.glass-panel\.sidebar-open\s*\{[\s\S]*?transform: translate3d\(0,0,0\) !important/);
  assert.match(shared, /#student-navigation-drawer \.mobile-close:hover/);
  assert.match(shared, /#student-navigation-drawer \.nav-item\.active/);
});

test("shared navigation preserves touch layouts and accessibility preferences", () => {
  assert.match(shared, /@media \(max-width: 760px\)/);
  assert.match(shared, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(shared, /@media \(prefers-reduced-transparency: reduce\)/);
  assert.match(shared, /:focus-visible/);
  assert.match(app, /aria-controls="student-navigation-drawer"/);
  assert.match(app, /title=\{sidebarCollapsed \? "Expand left navigation" : "Collapse left navigation"\}/);
});

test("MIΛ keeps its distinct conversation-history drawer and header controls", () => {
  const miaStyles = read("src/components/MiaExperienceRefresh.css");
  assert.match(mia, /className="mia-history-drawer"/);
  assert.match(mia, /className="mia-history-toggle"/);
  assert.match(miaStyles, /\.mia-history-toggle:hover/);
  assert.match(miaStyles, /mia-history-collapsed/);
});
