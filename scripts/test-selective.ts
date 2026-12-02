import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export type SelectivePlan =
  | { mode: "skip"; reason: string; files: string[]; fallbackFiles: [] }
  | { mode: "selective"; reason: string; files: string[]; fallbackFiles: [] }
  | { mode: "full"; reason: string; files: string[]; fallbackFiles: string[] };

export const SHARED_EXACT_PATHS: readonly string[] = [
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.json",
  "tsconfig.tooling.json",
  "vitest.config.ts",
  "axi-credential.schema.json",
  "src/catalogue.ts",
  "src/cli.ts",
  "src/hooks.ts",
  "src/private-file.ts",
  "src/profiles.ts",
  "src/redact.ts",
  "src/transport.ts",
  "src/writes.ts",
];

export const SHARED_PATH_PREFIXES: readonly string[] = [
  "bin/",
  "inventory/",
  "scripts/",
  "test/fixtures/",
  "test/support/",
];

export const DOCS_EXACT_PATHS: readonly string[] = [
  "AGENTS.md",
  "CHANGELOG.md",
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "LICENSE",
  "README.md",
];

export const DOCS_PATH_PREFIXES: readonly string[] = [
  "docs/",
  "skills/",
];

const sharedExactSet = new Set(SHARED_EXACT_PATHS);
const docsExactSet = new Set(DOCS_EXACT_PATHS);

export function normalizePath(filePath: string): string {
  return filePath.trim().replaceAll("\\", "/").replace(/^\.\//, "");
}

export function isDocsOnlyPath(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  if (!normalized) return false;
  return docsExactSet.has(normalized)
    || DOCS_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix))
    || /^[^/]+\.md$/.test(normalized);
}

export function isSharedFallbackPath(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  if (!normalized) return false;
  return sharedExactSet.has(normalized)
    || SHARED_PATH_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export function isLeafCodeOrTestPath(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  if (!normalized || isSharedFallbackPath(normalized)) return false;
  return /^src\/[^/]+\.ts$/.test(normalized) || /^test\/.*\.test\.ts$/.test(normalized);
}

export function planSelectiveRun(changedFiles: readonly string[]): SelectivePlan {
  const files = [...new Set(changedFiles.map(normalizePath).filter(Boolean))].sort();
  if (files.length === 0) {
    return { mode: "skip", reason: "no changes against base ref", files: [], fallbackFiles: [] };
  }
  const sharedFiles = files.filter(isSharedFallbackPath);
  const unknownFiles = files.filter((file) => !isDocsOnlyPath(file) && !isSharedFallbackPath(file) && !isLeafCodeOrTestPath(file));
  if (sharedFiles.length > 0 || unknownFiles.length > 0) {
    const fallbackFiles = [...sharedFiles, ...unknownFiles];
    const reason = sharedFiles.length > 0 ? "shared or core files changed" : "unclassified files changed";
    return { mode: "full", reason, files, fallbackFiles };
  }
  if (files.every(isDocsOnlyPath)) {
    return { mode: "skip", reason: "docs-only diff", files, fallbackFiles: [] };
  }
  return { mode: "selective", reason: "leaf source or test files changed", files, fallbackFiles: [] };
}

export function readChangedFiles(root: string, baseRef: string): { ok: true; files: string[] } | { ok: false; reason: string } {
  const verify = spawnSync("git", ["rev-parse", "--verify", "--quiet", baseRef], { cwd: root, encoding: "utf8" });
  if (verify.error || verify.status !== 0) {
    return { ok: false, reason: `base ref "${baseRef}" could not be resolved` };
  }
  const diff = spawnSync("git", ["diff", "--name-only", "--no-renames", "-z", baseRef], { cwd: root, encoding: "utf8" });
  if (diff.error || diff.status !== 0) {
    return { ok: false, reason: `git diff against "${baseRef}" failed` };
  }
  const untracked = spawnSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8" });
  if (untracked.error || untracked.status !== 0) {
    return { ok: false, reason: "git ls-files for untracked files failed" };
  }
  const files = [...diff.stdout.split("\0"), ...untracked.stdout.split("\0")].map(normalizePath).filter(Boolean);
  return { ok: true, files };
}

function runSteps(root: string, guard: string, steps: readonly (readonly string[])[]): number {
  for (const args of steps) {
    const result = spawnSync(process.execPath, [...args], {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, NODE_OPTIONS: `--import=${guard}` },
    });
    if (result.error) throw result.error;
    if (result.status !== 0) return result.status ?? 1;
  }
  return 0;
}

function parseBaseRef(argv: readonly string[]): string {
  const index = argv.indexOf("--base");
  if (index !== -1 && argv[index + 1]) return argv[index + 1]!;
  return process.env.SELECTIVE_BASE || "origin/main";
}

function main() {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const guard = fileURLToPath(new URL("../test/support/deny-network.ts", import.meta.url));
  const baseRef = parseBaseRef(process.argv.slice(2));
  const changed = readChangedFiles(root, baseRef);
  const typecheckSteps: readonly (readonly string[])[] = [
    ["node_modules/typescript/bin/tsc", "-p", "tsconfig.json"],
    ["node_modules/typescript/bin/tsc", "--noEmit", "-p", "tsconfig.tooling.json"],
  ];

  if (!changed.ok) {
    console.log(`Selective test: ${changed.reason}; falling back to full suite.`);
    process.exitCode = runSteps(root, guard, [...typecheckSteps, ["node_modules/vitest/vitest.mjs", "run"]]);
    return;
  }

  const plan = planSelectiveRun(changed.files);
  if (plan.mode === "skip") {
    console.log(`Selective test: ${plan.reason} (${plan.files.length} file(s)); skipping typecheck and tests.`);
    return;
  }
  if (plan.mode === "full") {
    console.log(`Selective test: ${plan.reason} (${plan.fallbackFiles.join(", ")}); falling back to full suite.`);
    process.exitCode = runSteps(root, guard, [...typecheckSteps, ["node_modules/vitest/vitest.mjs", "run"]]);
    return;
  }

  console.log(`Selective test: ${plan.reason} (${plan.files.join(", ")}); running build, typecheck, and vitest --changed ${baseRef}.`);
  process.exitCode = runSteps(root, guard, [
    ...typecheckSteps,
    ["node_modules/vitest/vitest.mjs", "run", "--changed", baseRef, "--passWithNoTests"],
  ]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
