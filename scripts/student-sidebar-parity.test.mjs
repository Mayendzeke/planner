import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = read("src/App.tsx");
const entry = read("src/main.tsx");
const mia = read("src/components/MiaChat.tsx");
const shared = read("src/student-navigation-unified.css");
const marker = "MIΛ-inspired final desktop contract";
const finalLayerStart = shared.indexOf(marker);
const finalLayer = shared.slice(finalLayerStart);

test("every Student route uses the same outer navigation component", () => {
  assert.ok(finalLayerStart > 0, "The final shared navigation contract is missing.");
  assert.match(app, /className=\{\s*"app-shell"\s*\+\s*\(page === "MIΛ" \? " app-shell-mia" : ""\)/);
  assert.match(app, /<aside id="student-navigation-drawer"/);
  assert.match(app, /className="desktop-sidebar-toggle"/);
  assert.match(app, /aria-controls="student-navigation-drawer"/);
  assert.match(entry, /import "\.\/student-navigation-unified\.css";/);
  assert.match(mia, /import "\.\.\/student-navigation-unified\.css";/);
});

test("the desktop brand row places the same collapse control at the right edge on all routes", () => {
  assert.match(finalLayer, /\.app-shell > #student-navigation-drawer > \.brand/);
  assert.match(finalLayer, /\.app-shell > #student-navigation-drawer > \.brand > \.desktop-sidebar-toggle\s*\{[\s\S]*?order: 1 !important[\s\S]*?margin: 0 0 0 auto !important/);
  assert.match(finalLayer, /\.app-shell > #student-navigation-drawer > \.brand > \.desktop-sidebar-toggle:hover/);
  assert.match(finalLayer, /\.app-shell > #student-navigation-drawer > \.brand > \.desktop-sidebar-toggle:active/);
  assert.doesNotMatch(finalLayer, /\.app-shell:not\(\.app-shell-mia\)/);
});

test("the collapsed 76px rail follows the MIΛ logo, control, icon and spacing pattern", () => {
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer\s*\{[\s\S]*?width: 76px !important/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer > \.brand\s*\{[\s\S]*?flex-direction: column !important[\s\S]*?align-items: center !important/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer > \.brand > \.desktop-sidebar-toggle\s*\{[\s\S]*?position: relative !important[\s\S]*?order: 1 !important[\s\S]*?inset: auto !important[\s\S]*?width: 42px !important[\s\S]*?height: 40px !important/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.nav-item\s*\{[\s\S]*?width: 46px !important[\s\S]*?height: 46px !important/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.nav-item:hover:not\(:disabled\)/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.nav-item.active/);
});

test("the compact profile shortcut stays visible and uses the same raised treatment", () => {
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.profile-card-main\s*\{[\s\S]*?display: grid !important[\s\S]*?border-radius: 14px !important[\s\S]*?box-shadow:/);
  assert.match(finalLayer, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.profile-card-main \.avatar/);
});

test("mobile keeps its off-canvas drawer and does not expose the desktop collapse control", () => {
  assert.match(finalLayer, /@media \(max-width: 760px\)\s*\{[\s\S]*?\.app-shell > #student-navigation-drawer \.desktop-sidebar-toggle\s*\{\s*display: none !important/);
  assert.match(shared, /\.app-shell > #student-navigation-drawer\.glass-panel\.sidebar-open\s*\{[\s\S]*?transform: translate3d\(0,0,0\) !important/);
  assert.match(shared, /#student-navigation-drawer \.mobile-close:hover/);
});
