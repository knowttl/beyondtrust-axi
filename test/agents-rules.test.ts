import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  lineCount,
  nonNegotiableTitles,
  pastedBstackText,
  testQualityMarker,
  testQualitySentences,
  withinBudget,
  forbiddenLines,
  hasForbiddenLine,
  bytesUnderLimit,
  linesUnderLimit,
} from "./support/agents-rules.js";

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

describe("forbidden line comparator", () => {
  it("flags the lowercase spelling of the tests-never-required-first line", () => {
    expect(hasForbiddenLine("tests are never required first\n")).toBe(true);
  });

  it("flags the capitalized spelling of the tests-never-required-first line", () => {
    expect(hasForbiddenLine("Tests are never required first\n")).toBe(true);
  });

  it("passes text without a forbidden line", () => {
    expect(hasForbiddenLine("Run the checks before review.\n")).toBe(false);
  });

  it.each(forbiddenLines)("flags the forbidden line %s", (line) => {
    expect(hasForbiddenLine(`${line}\n`)).toBe(true);
  });
});

describe("live budget comparators", () => {
  it("rejects exactly 4096 bytes in the byte comparator", () => {
    expect(bytesUnderLimit(Buffer.alloc(4096))).toBe(false);
  });

  it("accepts exactly 4095 bytes in the byte comparator", () => {
    expect(bytesUnderLimit(Buffer.alloc(4095))).toBe(true);
  });

  it("rejects exactly 25 lines in the line comparator", () => {
    expect(linesUnderLimit("x\n".repeat(25))).toBe(false);
  });

  it("accepts exactly 24 lines in the line comparator", () => {
    expect(linesUnderLimit("x\n".repeat(24))).toBe(true);
  });
});

describe("AGENTS.md", () => {
  it("stays under 4096 bytes", () => {
    expect(bytesUnderLimit(raw)).toBe(true);
  });

  it("stays under 25 lines", () => {
    expect(linesUnderLimit(agents)).toBe(true);
  });

  it("does not carry the line Tests are never required first", () => {
    expect(agents).not.toContain("Tests are never required first");
  });

  it("does not carry the lowercase line tests are never required first", () => {
    expect(agents).not.toContain("tests are never required first");
  });

  it("does not carry the line Canonical source: knowttl/bstack", () => {
    expect(agents).not.toContain("Canonical source: knowttl/bstack");
  });

  it("points to the canonical test-quality rules in the verification skill", () => {
    expect(agents).toContain("Read the canonical test-quality rules in the verification skill.");
  });

  it("points to docs/testing.md for test quality", () => {
    expect(agents).toContain("**Test quality.** See docs/testing.md.");
  });

  it("points to the bstack Non-negotiables in /bstack-mode", () => {
    expect(agents).toContain("Follow the bstack Non-negotiables in /bstack-mode.");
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
