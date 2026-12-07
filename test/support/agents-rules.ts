export const maxBytes = 4096;
export const maxLines = 25;

export const nonNegotiableTitles = [
  "Audit before editing.",
  "Enforce the constraint ladder.",
  "Prove checks before trusting them.",
  "Verify real behaviour.",
  "Match ceremony to stakes.",
  "Derive the design from observable contracts.",
];

export const testQualitySentences = [
  "Write and review every test against these rules.",
  "Trust upstream invariants: do not test states that types, schemas or database constraints already rule out.",
  "Assert outcomes from an agreed source",
  "Mock only true external boundaries",
  "Test through the public interface: no private helpers",
  "Every assertion must be able to fail when the behaviour breaks",
];

export const testQualityMarker = "BEGIN canonical test-quality rules";

export function lineCount(text: string): number {
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}

export function pastedNonNegotiables(text: string): number {
  return text.split("\n").filter((line) => nonNegotiableTitles.some((title) => line.includes(title))).length;
}

export function pastedTestQualitySentences(text: string): number {
  return testQualitySentences.filter((sentence) => text.includes(sentence)).length;
}

export function pastedBstackText(text: string): boolean {
  return pastedNonNegotiables(text) >= 2 || pastedTestQualitySentences(text) >= 2 || text.includes(testQualityMarker);
}

export function withinBudget(raw: Buffer): boolean {
  return bytesUnderLimit(raw) && linesUnderLimit(raw.toString("utf8"));
}

export const forbiddenLines = [
  "Tests are never required first",
  "tests are never required first",
  "Canonical source: knowttl/bstack",
];

export function hasForbiddenLine(text: string): boolean {
  return forbiddenLines.some((line) => text.includes(line));
}

export function bytesUnderLimit(raw: Buffer): boolean {
  return raw.length < maxBytes;
}

export function linesUnderLimit(text: string): boolean {
  return lineCount(text) < maxLines;
}
