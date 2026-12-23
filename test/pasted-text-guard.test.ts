import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

type Step = { name: string; args: string[] };

async function freshnessStep(): Promise<Step | undefined> {
  const module = (await import(new URL("../scripts/steps.ts", import.meta.url).href).catch(() => ({ steps: [] }))) as { steps: Step[] };
  return module.steps.find((step) => step.name === "docs-fresh");
}

const docsFreshStep = await freshnessStep();

function runFreshness(step: Step | undefined, docsRoot: string) {
  assert.ok(step, "the required command defines a docs-fresh step");
  const repo = fileURLToPath(new URL("../", import.meta.url));
  return spawnSync(process.execPath, step.args, { cwd: repo, encoding: "utf8", env: { ...process.env, GENERATE_DOCS_ROOT: docsRoot } });
}

function docsFixture(stale: boolean): string {
  const dir = mkdtempSync(join(tmpdir(), "docs-fixture-"));
  for (const path of ["inventory/commands.json", "docs/commands.md", "skills/beyondtrust-axi/SKILL.md"]) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    const content = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    writeFileSync(join(dir, path), stale && path === "docs/commands.md" ? `${content}\nstale\n` : content);
  }
  return dir;
}

it("required command freshness step fails on a stale generated document", () => {
  const dir = docsFixture(true);
  try {
    const result = runFreshness(docsFreshStep, dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Generated documentation is stale: docs\/commands.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("required command freshness step passes on fresh generated documents", () => {
  const dir = docsFixture(false);
  try {
    const result = runFreshness(docsFreshStep, dir);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
