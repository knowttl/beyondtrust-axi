import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

type Rules = {
  pastedBstackText: (text: string) => boolean;
  distinctTestQualitySentences: (text: string) => number;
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

const frozenSentences = [
  "Write and review every test against these rules.",
  "Trust upstream invariants: do not test states that types, schemas or database constraints already rule out.",
  "Assert outcomes from an agreed source",
  "Mock only true external boundaries",
  "Test through the public interface: no private helpers",
  "Every assertion must be able to fail when the behaviour breaks",
];

it("each frozen test-quality sentence is counted once", () => {
  frozenSentences.forEach((sentence, index) => {
    const text = frozenSentences.slice(0, index + 1).join("\n");
    assert.equal(rules.distinctTestQualitySentences(text), index + 1);
  });
});

it("one frozen test-quality sentence passes and two fail", () => {
  assert.equal(rules.pastedBstackText(`${frozenSentences[2]}\n`), false);
  assert.equal(rules.pastedBstackText(`${frozenSentences[2]}\n${frozenSentences[3]}\n`), true);
  assert.equal(rules.pastedBstackText(`${frozenSentences[0]} ${frozenSentences[5]}\n`), true);
});

it("required command checks generated documents", () => {
  const command = readFileSync(new URL("../scripts/test.ts", import.meta.url), "utf8");
  assert.ok(command.includes('"scripts/generate-docs.ts", "--check"'));
});
