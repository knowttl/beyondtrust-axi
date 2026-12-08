import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));
const retiredGate = /(?<![.\w/-])no-mistakes(?![\w-])/i;

function markdownUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return relative(root, path).split(sep).join("/") === "docs/design" ? [] : markdownUnder(path);
    return entry.name.endsWith(".md") && !/^CHANGELOG/i.test(entry.name) ? [path] : [];
  });
}

test("retired gate is not described in instruction files or docs", () => {
  const files = ["AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md", "README.md"].map((name) => join(root, name)).filter(existsSync);
  if (existsSync(join(root, "docs"))) files.push(...markdownUnder(join(root, "docs")));
  const offenders = files.flatMap((file) => readFileSync(file, "utf8").split("\n").flatMap((line, index) => retiredGate.test(line) ? [`${relative(root, file)}:${index + 1}`] : []));
  if (existsSync(join(root, ".no-mistakes.yaml"))) offenders.push(".no-mistakes.yaml");
  expect(offenders, `retired gate still referenced at: ${offenders.join(", ")}`).toEqual([]);
});
