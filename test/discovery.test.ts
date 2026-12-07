import { readdirSync } from "node:fs";
import { join, matchesGlob, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import config from "../vitest.config.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const testDir = join(root, "test");
const helperDirs = [join(testDir, "support"), join(testDir, "fixtures")];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (!entry.isDirectory()) return [relative(root, path)];
    return helperDirs.includes(path) ? [] : files(path);
  });
}

describe("test discovery", () => {
  it("leaves no file under test/ outside the Vitest include pattern", () => {
    const include = config.test?.include ?? ["**/*.test.ts"];
    const strays = files(testDir).filter((file) => !include.some((pattern) => matchesGlob(file, pattern)));
    expect(strays, `outside the discovery pattern ${include.join(", ")}: ${strays.join(", ")}`).toEqual([]);
  });
});
