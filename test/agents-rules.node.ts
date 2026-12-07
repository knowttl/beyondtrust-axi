import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const agents = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");

test("AGENTS.md keeps the markdown dash and sentence-per-line rule", () => {
  assert.match(agents, /plain dashes/);
  assert.match(agents, /one full sentence per line/);
});
