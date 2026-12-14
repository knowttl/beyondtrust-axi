import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Edit =
  | { file: string; find: string; replace: string }
  | { file: string; append: string }
  | { file: string; create: string };

type Proof = { suite: string; test: string; testFile: string; mutation: string; edit: Edit };

const rules = "test/support/agents-rules.ts";
const agentsTest = "test/agents-rules.test.ts";
const discoveryTest = "test/discovery.test.ts";
const pastedTest = "test/pasted-text-guard.test.ts";

const swap = (file: string, find: string, replace: string): Edit => ({ file, find, replace });
const lineCountReturn = 'return text.split("\\n").length - (text.endsWith("\\n") ? 1 : 0);';
const bytesReturn = "return raw.length < maxBytes;";
const linesReturn = "return lineCount(text) < maxLines;";
const marker = 'export const testQualityMarker = "BEGIN canonical test-quality rules";';
const titlesGate = "pastedNonNegotiables(text) >= 2";
const sentencesGate = "distinctTestQualitySentences(text) >= 2";
const forbiddenReturn = "return forbiddenLines.some((line) => text.includes(line));";
const pad = (count: number) => "\n" + "\n".repeat(count);
const withoutLine = (line: string) => `forbiddenLines.some((line) => line !== ${JSON.stringify(line)} && text.includes(line))`;

const pointers = [
  "Read the canonical test-quality rules in the verification skill.",
  "**Test quality.** See docs/testing.md.",
  "Follow the bstack Non-negotiables in /bstack-mode.",
];
const forbidden = ["Tests are never required first", "tests are never required first", "Canonical source: knowttl/bstack"];

const proofs: Proof[] = [
  { suite: "line counting", test: "counts a newline-terminated text by its real lines", testFile: agentsTest, mutation: "lineCount stops discounting the final newline", edit: swap(rules, lineCountReturn, 'return text.split("\\n").length;') },
  { suite: "line counting", test: "counts an unterminated final line", testFile: agentsTest, mutation: "lineCount drops the final unterminated line", edit: swap(rules, lineCountReturn, 'return text.split("\\n").length - 1;') },
  { suite: "line counting", test: "counts trailing blank lines", testFile: agentsTest, mutation: "lineCount trims trailing blank lines", edit: swap(rules, lineCountReturn, 'return text.trimEnd().split("\\n").length;') },
  { suite: "budget rule", test: "passes exactly 4095 bytes", testFile: agentsTest, mutation: "byte limit tightened to 4095", edit: swap(rules, bytesReturn, "return raw.length < 4095;") },
  { suite: "budget rule", test: "fails exactly 4096 bytes", testFile: agentsTest, mutation: "byte comparator loosened to <=", edit: swap(rules, bytesReturn, "return raw.length <= maxBytes;") },
  { suite: "budget rule", test: "passes 24 lines", testFile: agentsTest, mutation: "line limit tightened to 24", edit: swap(rules, linesReturn, "return lineCount(text) < 24;") },
  { suite: "budget rule", test: "fails 25 lines", testFile: agentsTest, mutation: "line comparator loosened to <=", edit: swap(rules, linesReturn, "return lineCount(text) <= maxLines;") },
  { suite: "budget rule", test: "fails a file padded with trailing blank lines to 25 lines", testFile: agentsTest, mutation: "lineCount trims trailing blank lines", edit: swap(rules, lineCountReturn, 'return text.trimEnd().split("\\n").length;') },
  { suite: "pasted bstack text detection", test: "fails two pasted Non-negotiable lines", testFile: agentsTest, mutation: "title threshold raised to 3", edit: swap(rules, titlesGate, "pastedNonNegotiables(text) >= 3") },
  { suite: "pasted bstack text detection", test: "fails the canonical test-quality marker", testFile: agentsTest, mutation: "marker check removed", edit: swap(rules, " || text.includes(testQualityMarker)", "") },
  { suite: "pasted bstack text detection", test: "passes one Non-negotiable title on its own", testFile: agentsTest, mutation: "title threshold lowered to 1", edit: swap(rules, titlesGate, "pastedNonNegotiables(text) >= 1") },
  ...pointers.map((line, index): Proof => ({
    suite: "pasted bstack text detection",
    test: `passes the pointer line ${line}`,
    testFile: agentsTest,
    mutation: `marker widened to match the pointer line ${index + 1}`,
    edit: swap(rules, marker, `export const testQualityMarker = ${JSON.stringify(line.slice(0, 30))};`),
  })),
  { suite: "forbidden line comparator", test: "flags the lowercase spelling of the tests-never-required-first line", testFile: agentsTest, mutation: "comparator ignores the lowercase spelling", edit: swap(rules, forbiddenReturn, `return ${withoutLine("tests are never required first")};`) },
  { suite: "forbidden line comparator", test: "flags the capitalized spelling of the tests-never-required-first line", testFile: agentsTest, mutation: "comparator ignores the capitalized spelling", edit: swap(rules, forbiddenReturn, `return ${withoutLine("Tests are never required first")};`) },
  { suite: "forbidden line comparator", test: "passes text without a forbidden line", testFile: agentsTest, mutation: "comparator flags every non-empty text", edit: swap(rules, forbiddenReturn, "return text.length > 0;") },
  ...forbidden.map((line): Proof => ({
    suite: "forbidden line comparator",
    test: `flags the forbidden line ${line}`,
    testFile: agentsTest,
    mutation: `comparator ignores ${line}`,
    edit: swap(rules, forbiddenReturn, `return ${withoutLine(line)};`),
  })),
  { suite: "live budget comparators", test: "rejects exactly 4096 bytes in the byte comparator", testFile: agentsTest, mutation: "byte comparator loosened to <=", edit: swap(rules, bytesReturn, "return raw.length <= maxBytes;") },
  { suite: "live budget comparators", test: "accepts exactly 4095 bytes in the byte comparator", testFile: agentsTest, mutation: "byte limit tightened to 4095", edit: swap(rules, bytesReturn, "return raw.length < 4095;") },
  { suite: "live budget comparators", test: "rejects exactly 25 lines in the line comparator", testFile: agentsTest, mutation: "line comparator loosened to <=", edit: swap(rules, linesReturn, "return lineCount(text) <= maxLines;") },
  { suite: "live budget comparators", test: "accepts exactly 24 lines in the line comparator", testFile: agentsTest, mutation: "line limit tightened to 24", edit: swap(rules, linesReturn, "return lineCount(text) < 24;") },
  { suite: "AGENTS.md", test: "stays under 4096 bytes", testFile: agentsTest, mutation: "AGENTS.md padded past 4096 bytes", edit: { file: "AGENTS.md", append: "x".repeat(4096) + "\n" } },
  { suite: "AGENTS.md", test: "stays under 25 lines", testFile: agentsTest, mutation: "AGENTS.md padded with blank lines to 25 lines", edit: { file: "AGENTS.md", append: pad(25) } },
  ...forbidden.map((line): Proof => ({
    suite: "AGENTS.md",
    test: line === forbidden[0] ? "does not carry the line Tests are never required first" : line === forbidden[1] ? "does not carry the lowercase line tests are never required first" : "does not carry the line Canonical source: knowttl/bstack",
    testFile: agentsTest,
    mutation: `AGENTS.md gains the line ${line}`,
    edit: { file: "AGENTS.md", append: `${line}\n` },
  })),
  { suite: "AGENTS.md", test: "points to the canonical test-quality rules in the verification skill", testFile: agentsTest, mutation: "pointer line removed from AGENTS.md", edit: swap("AGENTS.md", pointers[0] as string, "") },
  { suite: "AGENTS.md", test: "points to docs/testing.md for test quality", testFile: agentsTest, mutation: "pointer line removed from AGENTS.md", edit: swap("AGENTS.md", pointers[1] as string, "") },
  { suite: "AGENTS.md", test: "points to the bstack Non-negotiables in /bstack-mode", testFile: agentsTest, mutation: "pointer line removed from AGENTS.md", edit: swap("AGENTS.md", pointers[2] as string, "") },
  { suite: "AGENTS.md", test: "does not paste bstack text", testFile: agentsTest, mutation: "AGENTS.md gains two Non-negotiable titles", edit: { file: "AGENTS.md", append: "Audit before editing. Enforce the constraint ladder.\n" } },
  { suite: "AGENTS.md", test: "keeps the plain dashes rule", testFile: agentsTest, mutation: "plain dashes rule removed from AGENTS.md", edit: swap("AGENTS.md", "plain dashes", "dashes") },
  { suite: "AGENTS.md", test: "keeps the one full sentence per line rule", testFile: agentsTest, mutation: "one full sentence per line rule removed from AGENTS.md", edit: swap("AGENTS.md", "one full sentence per line", "one sentence") },
  { suite: "test discovery", test: "leaves no file under test/ outside the Vitest include pattern", testFile: discoveryTest, mutation: "stray test/scratch.node.ts added", edit: { file: "test/scratch.node.ts", create: "export {};\n" } },
  { suite: "test discovery", test: "leaves no test-named file inside a helper folder", testFile: discoveryTest, mutation: "test/support/scratch.node.ts added", edit: { file: "test/support/scratch.node.ts", create: "export {};\n" } },
  { suite: "", test: "two distinct Non-negotiable titles on one line are pasted bstack text", testFile: pastedTest, mutation: "title threshold raised to 3", edit: swap(rules, titlesGate, "pastedNonNegotiables(text) >= 3") },
  { suite: "", test: "one Non-negotiable title repeated on two lines is not pasted bstack text", testFile: pastedTest, mutation: "titles counted per occurrence", edit: swap(rules, "return nonNegotiableTitles.filter((title) => text.includes(title)).length;", "return nonNegotiableTitles.reduce((count, title) => count + text.split(title).length - 1, 0);") },
  { suite: "", test: "each frozen test-quality sentence is counted once", testFile: pastedTest, mutation: "last sentence dropped from the counter", edit: swap(rules, "return testQualitySentences.filter((sentence) => text.includes(sentence)).length;", "return testQualitySentences.slice(0, 5).filter((sentence) => text.includes(sentence)).length;") },
  { suite: "", test: "one frozen test-quality sentence passes and two fail", testFile: pastedTest, mutation: "sentence threshold raised to 3", edit: swap(rules, sentencesGate, "distinctTestQualitySentences(text) >= 3") },
  { suite: "", test: "required command freshness step fails on a stale generated document", testFile: pastedTest, mutation: "docs-fresh step drops --check", edit: swap("scripts/steps.ts", '["scripts/generate-docs.ts", "--check"]', '["scripts/generate-docs.ts"]') },
  { suite: "", test: "required command freshness step passes on fresh generated documents", testFile: pastedTest, mutation: "staleness comparator inverted", edit: swap("scripts/generate-docs.ts", 'readFileSync(url, "utf8") !== content', 'readFileSync(url, "utf8") === content') },
];

const origin = fileURLToPath(new URL("../../", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "prove-guards-"));
const copy = join(work, "repo");
const output = join(work, "report.json");
const skip = new Set([".git", "node_modules"]);

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prepare(): void {
  cpSync(origin, copy, { recursive: true, filter: (source) => !skip.has(source.slice(origin.length).split("/")[0] ?? "") });
  symlinkSync(join(origin, "node_modules"), join(copy, "node_modules"));
}

function apply(edit: Edit): void {
  const path = join(copy, edit.file);
  if ("create" in edit) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, edit.create);
    return;
  }
  const before = readFileSync(path, "utf8");
  if ("append" in edit) {
    writeFileSync(path, before + edit.append);
    return;
  }
  if (before.split(edit.find).length !== 2) throw new Error(`mutation target must occur once in ${edit.file}: ${edit.find}`);
  writeFileSync(path, before.replace(edit.find, () => edit.replace));
}

function restore(edit: Edit): void {
  const path = join(copy, edit.file);
  if ("create" in edit) {
    rmSync(path, { force: true });
    return;
  }
  cpSync(join(origin, edit.file), path);
}

type Outcome = { passed: boolean; assertion: string };

function run(proof: Proof): Outcome {
  const name = `${escape(proof.test)}$`;
  const result = spawnSync(process.execPath, ["scripts/isolated.ts", process.execPath, "node_modules/vitest/vitest.mjs", "run", proof.testFile, "-t", name, "--reporter=json", `--outputFile=${output}`], { cwd: copy, encoding: "utf8" });
  if (result.error) throw result.error;
  const report = JSON.parse(readFileSync(output, "utf8")) as { numTotalTests: number; numPassedTests: number; numFailedTests: number; testResults: { message: string; assertionResults: { failureMessages: string[] }[] }[] };
  if (report.numPassedTests + report.numFailedTests !== 1) throw new Error(`filter ran ${report.numPassedTests + report.numFailedTests} tests for ${proof.test}`);
  if (report.numPassedTests === 1) return { passed: true, assertion: "" };
  const message = report.testResults.flatMap((file) => file.assertionResults.flatMap((item) => item.failureMessages))[0] ?? "";
  if (!message.startsWith("AssertionError")) throw new Error(`failure is not an assertion for ${proof.test}: ${message.slice(0, 200)}`);
  return { passed: false, assertion: (message.split("\n")[0] ?? "").replaceAll(work, "<copy>").slice(0, 110) };
}

const rows: string[] = ["| test | mutation | failing assertion | pass after restore |", "|---|---|---|---|"];
let bad = 0;
try {
  prepare();
  for (const proof of proofs) {
    const label = proof.suite ? `${proof.suite} > ${proof.test}` : proof.test;
    const baseline = run(proof);
    if (!baseline.passed) throw new Error(`test fails before mutation: ${label}`);
    apply(proof.edit);
    const mutated = run(proof);
    restore(proof.edit);
    const after = run(proof);
    const ok = !mutated.passed && after.passed;
    if (!ok) bad += 1;
    rows.push(`| ${label.replaceAll("|", "\\|")} | ${proof.mutation.replaceAll("|", "\\|")} | ${mutated.passed ? "NONE (test still passed)" : mutated.assertion.replaceAll("|", "\\|")} | ${after.passed ? "yes" : "no"} |`);
  }
  if (!existsSync(copy)) throw new Error("copy missing");
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(rows.join("\n"));
console.log(`\n${proofs.length} proofs, ${bad} failed`);
process.exitCode = bad === 0 ? 0 : 1;
