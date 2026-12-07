import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lineCount } from "./support/line-count.ts";

const agents = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");

describe("line counting", () => {
  it("counts a newline-terminated text by its real lines", () => {
    expect(lineCount("line\n".repeat(24))).toBe(24);
  });

  it("counts an unterminated final line", () => {
    expect(lineCount("a\nb")).toBe(2);
  });
});

describe("AGENTS.md", () => {
  it("stays under 25 lines", () => {
    expect(lineCount(agents)).toBeLessThan(25);
  });

  it("stays under 4096 bytes", () => {
    expect(Buffer.byteLength(agents, "utf8")).toBeLessThan(4096);
  });

  it("does not paste the bstack Non-negotiables", () => {
    expect(agents).not.toMatch(/non-negotiables?/i);
  });

  it("does not paste the canonical test-quality block", () => {
    expect(agents).not.toMatch(/Canonical source: knowttl\/bstack/);
    expect(agents).not.toMatch(/\*\*Test quality\.\*\*/);
  });

  it("does not carry a tests-are-never-required-first line", () => {
    expect(agents).not.toMatch(/tests are never required first/i);
  });

  it("keeps the markdown dash and sentence-per-line rule", () => {
    expect(agents).toMatch(/plain dashes/);
    expect(agents).toMatch(/one full sentence per line/);
  });
});
