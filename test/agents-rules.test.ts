import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  lineCount,
  nonNegotiableTitles,
  pastedBstackText,
  testQualityMarker,
  testQualitySentences,
  withinBudget,
} from "./support/agents-rules.ts";

const raw = readFileSync(new URL("../AGENTS.md", import.meta.url));
const agents = raw.toString("utf8");

function sized(bytes: number, lines: number): Buffer {
  const body = "a\n".repeat(lines - 1);
  return Buffer.from(body + "b".repeat(bytes - body.length));
}

describe("line counting", () => {
  it("counts a newline-terminated text by its real lines", () => {
    expect(lineCount("line\n".repeat(24))).toBe(24);
  });

  it("counts an unterminated final line", () => {
    expect(lineCount("a\nb")).toBe(2);
  });

  it("counts trailing blank lines", () => {
    expect(lineCount("a\n\n\n")).toBe(3);
  });
});

describe("budget rule", () => {
  it("passes exactly 4095 bytes", () => {
    expect(withinBudget(sized(4095, 3))).toBe(true);
  });

  it("fails exactly 4096 bytes", () => {
    expect(withinBudget(sized(4096, 3))).toBe(false);
  });

  it("passes 24 lines", () => {
    expect(withinBudget(Buffer.from("x\n".repeat(24)))).toBe(true);
  });

  it("fails 25 lines", () => {
    expect(withinBudget(Buffer.from("x\n".repeat(25)))).toBe(false);
  });

  it("fails a file padded with trailing blank lines to 25 lines", () => {
    expect(withinBudget(Buffer.from("x\n" + "\n".repeat(24)))).toBe(false);
  });
});

describe("pasted bstack text detection", () => {
  it("fails pasted test-quality rules without any HTML comment", () => {
    expect(pastedBstackText(testQualitySentences.join("\n"))).toBe(true);
  });

  it("fails two pasted Non-negotiable lines", () => {
    expect(pastedBstackText(`1. ${nonNegotiableTitles[0]} text\n2. ${nonNegotiableTitles[1]} text\n`)).toBe(true);
  });

  it("fails the canonical test-quality marker", () => {
    expect(pastedBstackText(`<!-- ${testQualityMarker} -->\n`)).toBe(true);
  });

  it("passes one Non-negotiable title on its own", () => {
    expect(pastedBstackText(`${nonNegotiableTitles[0]}\n`)).toBe(false);
  });

  it.each([
    "Read the canonical test-quality rules in the verification skill.",
    "**Test quality.** See docs/testing.md.",
    "Follow the bstack Non-negotiables in /bstack-mode.",
  ])("passes the pointer line %s", (line) => {
    expect(pastedBstackText(`${line}\n`)).toBe(false);
  });
});

describe("AGENTS.md", () => {
  it("stays under 4096 bytes", () => {
    expect(raw.length).toBeLessThan(4096);
  });

  it("stays under 25 lines", () => {
    expect(lineCount(agents)).toBeLessThan(25);
  });

  it("does not carry a tests-are-never-required-first line", () => {
    expect(agents).not.toContain("Tests are never required first");
  });

  it("does not carry the canonical source line", () => {
    expect(agents).not.toContain("Canonical source: knowttl/bstack");
  });

  it("does not paste bstack text", () => {
    expect(pastedBstackText(agents)).toBe(false);
  });

  it("keeps the plain dashes rule", () => {
    expect(agents).toContain("plain dashes");
  });

  it("keeps the one full sentence per line rule", () => {
    expect(agents).toContain("one full sentence per line");
  });
});
