import { readdirSync } from "node:fs";
import { basename, join, matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const testDir = join(root, "test");
const helperDirs = [join(testDir, "support"), join(testDir, "fixtures")];
const { default: config } = (await import(new URL("../vitest.config.ts", import.meta.url).href)) as {
  default: { test?: { include?: string[] } };
};
const include = config.test?.include ?? ["**/*.test.ts"];

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function testNamed(file: string): boolean {
  return [".test.", ".spec.", ".node."].some((marker) => basename(file).includes(marker));
}

describe("test discovery", () => {
  it("leaves no file under test/ outside the Vitest include pattern", () => {
    const strays = readdirSync(testDir, { withFileTypes: true })
      .flatMap((entry) => {
        const path = join(testDir, entry.name);
        if (helperDirs.includes(path)) return [];
        return entry.isDirectory() ? walk(path) : [path];
      })
      .map((path) => relative(root, path))
      .filter((file) => !include.some((pattern) => matchesGlob(file, pattern)));
    expect(strays, `outside the discovery pattern ${include.join(", ")}: ${strays.join(", ")}`).toEqual([]);
  });

  it("leaves no test-named file inside a helper folder", () => {
    const named = helperDirs.flatMap((dir) => walk(dir)).filter(testNamed).map((path) => relative(root, path));
    expect(named, `test-named files in helper folders: ${named.join(", ")}`).toEqual([]);
  });
});
