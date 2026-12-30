import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const avatar = read("src/components/MiaAvatar.tsx");
const chat = read("src/components/MiaChat.tsx");
const app = read("src/App.tsx");
const viewport = read("src/components/MiaViewportPolish.css");

test("Student MIΛ uses one graduate avatar for its identity and assistant messages", () => {
  assert.ok(avatar.includes("mia-graduate-avatar.svg"));
  assert.ok(chat.includes('<MiaAvatar size={34} className="mia-header-avatar"/>'));
  assert.ok(chat.includes('<MiaAvatar size={26}/>'));
  assert.ok(!chat.includes("Sparkles"));
  assert.ok(viewport.includes("mia-message-avatar .mia-avatar-image"));
});

test("Student MIΛ navigation and shortcut use the new avatar identity", () => {
  assert.ok(app.includes('name === "MIΛ" ? <MiaAvatar size={18}/>'));
  assert.ok(app.includes('<MiaAvatar size={16}/>'));
  assert.ok(!app.includes('<Brain size={14}/>'));
});
