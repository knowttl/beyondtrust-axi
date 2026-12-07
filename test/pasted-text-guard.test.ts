import assert from "node:assert/strict";

type Rules = {
  pastedBstackText: (text: string) => boolean;
};

const rules = (await import(new URL("./support/agents-rules.ts", import.meta.url).href)) as Rules;
const it = (
  process.env.VITEST ? (await import("vitest")).it : (await import("node:test")).it
) as (name: string, fn: () => void) => void;

it("two distinct Non-negotiable titles on one line are pasted bstack text", () => {
  const line = "Audit before editing. Enforce the constraint ladder.\n";
  assert.equal(rules.pastedBstackText(line), true);
});

it("one Non-negotiable title repeated on two lines is not pasted bstack text", () => {
  const text = "Audit before editing.\nAudit before editing.\n";
  assert.equal(rules.pastedBstackText(text), false);
});
