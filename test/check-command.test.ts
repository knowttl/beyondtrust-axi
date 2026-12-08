import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const scripts = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).scripts as Record<string, string>;

test("the check command installs dependencies in isolation without prompting before it runs", () => {
  expect(scripts.setup).toBe("node scripts/isolated.ts corepack pnpm install --frozen-lockfile --ignore-scripts --config.confirm-modules-purge=false");
  expect(scripts["test:selective"]!.startsWith("corepack pnpm run setup && ")).toBe(true);
});
