import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  DOCS_EXACT_PATHS,
  DOCS_PATH_PREFIXES,
  SHARED_EXACT_PATHS,
  SHARED_PATH_PREFIXES,
  planSelectiveRun,
  readChangedFiles,
} from "../scripts/test-selective.js";

test("empty diff skips tests and typecheck", () => {
  expect(planSelectiveRun([])).toEqual({
    mode: "skip",
    reason: "no changes against base ref",
    files: [],
    fallbackFiles: [],
  });
});

test.each([
  ...DOCS_EXACT_PATHS.map((file) => [file] as const),
  ...DOCS_PATH_PREFIXES.map((prefix) => [`${prefix}example.md`] as const),
  ["NOTES.md"] as const,
])("docs-only diff %s skips tests", (file) => {
  expect(planSelectiveRun([file])).toEqual({
    mode: "skip",
    reason: "docs-only diff",
    files: [file],
    fallbackFiles: [],
  });
});

test.each([
  "src/computer-writes.ts",
  "src/deletes.ts",
  "src/downloads.ts",
  "src/group-writes.ts",
  "src/identity-writes.ts",
  "src/jit-writes.ts",
  "src/policy-writes.ts",
  "src/resource-reads.ts",
  "src/response-diagnostics.ts",
  "src/windows-download.ts",
  "test/computer-writes.test.ts",
  "test/transport.test.ts",
])("leaf code or test file %s runs selectively", (file) => {
  expect(planSelectiveRun([file])).toEqual({
    mode: "selective",
    reason: "leaf source or test files changed",
    files: [file],
    fallbackFiles: [],
  });
});

test("leaf code combined with docs still runs selectively", () => {
  expect(planSelectiveRun(["docs/design.md", "src/computer-writes.ts"])).toEqual({
    mode: "selective",
    reason: "leaf source or test files changed",
    files: ["docs/design.md", "src/computer-writes.ts"],
    fallbackFiles: [],
  });
});

test.each([
  ...SHARED_EXACT_PATHS,
  ...SHARED_PATH_PREFIXES.map((prefix) => `${prefix}example.ts`),
])("shared or core file %s falls back to the full suite", (file) => {
  expect(planSelectiveRun([file])).toEqual({
    mode: "full",
    reason: "shared or core files changed",
    files: [file],
    fallbackFiles: [file],
  });
});

test("shared file mixed with leaf and docs files still falls back to the full suite", () => {
  expect(planSelectiveRun(["README.md", "src/computer-writes.ts", "test/support/local-cli.ts"])).toEqual({
    mode: "full",
    reason: "shared or core files changed",
    files: ["README.md", "src/computer-writes.ts", "test/support/local-cli.ts"],
    fallbackFiles: ["test/support/local-cli.ts"],
  });
});

test("unclassified files fall back to the full suite instead of silently skipping", () => {
  expect(planSelectiveRun(["release-please-config.json"])).toEqual({
    mode: "full",
    reason: "unclassified files changed",
    files: ["release-please-config.json"],
    fallbackFiles: ["release-please-config.json"],
  });
});

test("path normalization handles Windows separators and leading dot-slash", () => {
  expect(planSelectiveRun(["./src\\cli.ts"])).toEqual({
    mode: "full",
    reason: "shared or core files changed",
    files: ["src/cli.ts"],
    fallbackFiles: ["src/cli.ts"],
  });
});

test("renaming a shared file into docs triggers full-suite fallback", () => {
  const repo = mkdtempSync(join(tmpdir(), "beyondtrust-axi-selective-git-"));
  try {
    const git = (args: string[]) => {
      const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
    };
    git(["init"]);
    git(["config", "user.email", "test@example.test"]);
    git(["config", "user.name", "Test"]);
    mkdirSync(join(repo, "src"), { recursive: true });
    mkdirSync(join(repo, "docs"), { recursive: true });
    writeFileSync(join(repo, "src/cli.ts"), "export const main = () => 0;\n");
    git(["add", "src/cli.ts"]);
    git(["commit", "-m", "initial"]);
    git(["mv", "src/cli.ts", "docs/moved.md"]);

    const changed = readChangedFiles(repo, "HEAD");
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    expect(changed.files).toEqual(expect.arrayContaining(["src/cli.ts", "docs/moved.md"]));
    expect(planSelectiveRun(changed.files)).toEqual({
      mode: "full",
      reason: "shared or core files changed",
      files: ["docs/moved.md", "src/cli.ts"],
      fallbackFiles: ["src/cli.ts"],
    });
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});
