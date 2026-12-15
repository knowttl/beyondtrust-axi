import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

function runVitest(file: string, source: string, ...args: string[]) {
  const cwd = mkdtempSync(join(tmpdir(), "vitest-validation-"));
  try {
    symlinkSync(join(process.cwd(), "node_modules"), join(cwd, "node_modules"), "junction");
    mkdirSync(join(cwd, "test/support"), { recursive: true });
    mkdirSync(join(cwd, "src"));
    copyFileSync("test/support/deny-network.ts", join(cwd, "test/support/deny-network.ts"));
    writeFileSync(join(cwd, file), `import { test } from "vitest";\n${source}\n`);
    const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: "1" };
    delete env.CI;
    const result = spawnSync(process.execPath, [
      "node_modules/vitest/vitest.mjs", "run", "--config", join(process.cwd(), "vitest.config.ts"), ...args,
    ], { cwd, env, encoding: "utf8" });
    if (result.error) throw result.error;
    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test.each([
  ["src/example.test.ts", 'test.skip("omitted", () => {})'],
  ["test/example.test.ts", 'test.todo("omitted")'],
  ["src/example.spec.ts", 'test("omitted", ctx => ctx.skip())'],
])("rejects incomplete tests in %s", (file, source) => {
  const { status, output } = runVitest(file, source);
  expect(output).toContain(`skipped: ${file} > omitted`);
  expect(status).toBe(1);
});

test("rejects a focused test even when it is the only test", () => {
  const { status, output } = runVitest("test/example.test.ts", 'test.only("focused", () => {})');
  expect(output).toContain("Unexpected .only");
  expect(status).toBe(1);
});

test("permits local name filters to leave other tests unrun", () => {
  const { status, output } = runVitest("test/example.test.ts", `
    test("selected", () => {});
    test("other", () => { throw new Error("unfiltered") });
  `, "-t", "selected");
  expect(status, output).toBe(0);
  expect(output).toContain("1 passed");
});
