import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const app = read("src/App.tsx");
const viewport = read("src/components/MiaViewportPolish.css");
const miaEffects = read("src/components/MiaExperienceRefresh.css");

test("MIΛ preloading and React.lazy share one recoverable in-flight module request", () => {
  assert.match(app, /type MiaChatModule = typeof import\("\.\/components\/MiaChat"\)/);
  assert.match(app, /let miaChatModulePromise: Promise<MiaChatModule> \| undefined/);
  assert.match(app, /if \(!miaChatModulePromise\) \{[\s\S]*?miaChatModulePromise = recoverableLazyImport\(/);
  assert.match(app, /function preloadMiaChat\(\): void\s*\{\s*void loadMiaChatModule\(\)\.catch\(\(\) => undefined\);\s*\}/);
  assert.match(app, /const MiaChat = lazy\(loadMiaChatModule\)/);
  assert.match(app, /void loadMiaChatModule\(\)\.then\(commitNavigation\)\.catch\(commitNavigation\)/);
});

test("pointer, touch-pointer and keyboard focus all warm MIΛ before navigation", () => {
  for (const event of ["onPointerEnter", "onFocus", "onPointerDown"]) {
    assert.ok(
      app.includes(`${event}={name === "MIΛ" ? preloadMiaChat : undefined}`),
      "MIΛ must preload on " + event,
    );
  }
});

test("entering and leaving MIΛ skip the generic whole-page reveal without disabling normal page motion", () => {
  assert.match(app, /const \[pageMotionEnabled, setPageMotionEnabled\] = useState\(true\)/);
  assert.match(app, /const isMiaHandoff = nextPage === "MIΛ" \|\| currentPageRef\.current === "MIΛ"/);
  assert.match(app, /setPageMotionEnabled\(!isMiaHandoff\)/);
  assert.match(app, /className=\{"page-content "\+\(pageMotionEnabled \? "ss-motion-reveal " : ""\)/);
  assert.match(app, /startTransition\(\(\) => \{\s*setPage\(nextPage\);[\s\S]*?setPageMotionEnabled\(!isMiaHandoff\);\s*\}\)/);
});

test("the MIΛ app shell and workspace do not animate across incompatible layout modes", () => {
  assert.doesNotMatch(viewport, /transition:left\s*420ms/);
  assert.match(
    viewport,
    /\.app-shell-mia,\s*\.app-shell-mia > \.main-area\.main-area-mia,\s*\.app-shell-mia > \.main-area\.main-area-mia > \.page-content,[\s\S]*?transition: none !important/,
  );
});

test("MIΛ-local history and control transitions remain enabled", () => {
  assert.match(miaEffects, /\.app-shell-mia \.mia-history-toggle\{[\s\S]*?transition:transform/);
  assert.match(miaEffects, /\.mia-history-drawer\{[\s\S]*?transition:transform/);
  assert.match(miaEffects, /\.mia-history-toggle:hover/);
});


test("MIΛ waits for the shared recoverable lazy module before committing the visible route", () => {
  assert.match(app, /const navigationIntentRef = useRef\(0\)/);
  assert.match(app, /const navigationIntent = \+\+navigationIntentRef\.current/);
  assert.match(app, /if \(navigationIntent !== navigationIntentRef\.current\) return/);
  assert.match(app, /void loadMiaChatModule\(\)\.then\(commitNavigation\)\.catch\(commitNavigation\)/);
  assert.match(app, /Keep the current Student screen mounted until the companion component/);
});

test("Install and Profile footer styling is shared across regular Student tabs and MIΛ", () => {
  const shared = read("src/student-navigation-unified.css");
  const miaEmbedded = read("src/components/MiaEmbedded.css");
  assert.match(shared, /One shared Student footer across every route, including MIΛ/);
  assert.match(shared, /\.app-shell > #student-navigation-drawer > \.sidebar-bottom > \.install-app-link/);
  assert.match(shared, /\.app-shell > #student-navigation-drawer > \.sidebar-bottom > \.profile-card\.profile-card-with-id/);
  assert.match(shared, /\.app-shell-sidebar-collapsed > #student-navigation-drawer \.profile-card\s*\{[\s\S]*?display: flex !important/);
  assert.doesNotMatch(shared, /\.app-shell-mia\.app-shell-sidebar-collapsed[^\{]*\.profile-card\.profile-card-with-id/);
  assert.doesNotMatch(miaEmbedded, /app-shell-mia\.app-shell-sidebar-collapsed[^\n]*\.profile-card,/, "MIΛ must inherit the shared compact profile styling.");
});
