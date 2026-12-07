import assert from "node:assert/strict";
import test from "node:test";
import { lineCount } from "./support/line-count.ts";

test("newline-terminated text counts only its real lines", () => {
  assert.equal(lineCount("line\n".repeat(24)), 24);
});
