import { expect, test } from "vitest";
import { SecretRedactor } from "../src/redact.js";
import { VendorSecrets, withoutCredentials } from "../src/resource-reads.js";

const keys = ["password", "azureAdClientSecret", "reputationIntegrationApiKey", "name", "items", "detail"];
const credential = new Set(keys.slice(0, 3));

test.each([
  ["a number", 987654], ["a boolean", true], ["an object", { raw: "synthetic-nested" }], ["an array", ["synthetic-nested"]], ["a string", "synthetic-string"],
])("a credential field holding %s is replaced by the marker and its nested strings are registered", (_name, value) => {
  const redactor = new SecretRedactor();
  const secrets = new VendorSecrets(redactor, false);
  expect(secrets.apply({ password: value, other: "synthetic-nested and synthetic-string" })).toEqual({ password: "***redacted***", other: "synthetic-nested and synthetic-string" });
  expect(secrets.hidden).toBe(true);
  const nested = JSON.stringify(value).match(/synthetic-[a-z]+/)?.[0];
  if (nested) expect(redactor.text(`seen ${nested} elsewhere`)).toBe("seen ***redacted*** elsewhere");
});

test.each([["null", null], ["an empty string", ""], ["undefined", undefined]])("a credential field holding %s needs no marker and no notice", (_name, value) => {
  const secrets = new VendorSecrets(new SecretRedactor(), false);
  expect(secrets.apply({ password: value })).toEqual({ password: value });
  expect(secrets.hidden).toBe(false);
});

// Seeded so a failure is reproducible.
function random(seed: number) { return () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; }
function generate(next: () => number, depth: number, counter: { n: number }): unknown {
  const pick = Math.floor(next() * (depth > 3 ? 5 : 7));
  const leaf = () => `synthetic-leaf-${counter.n++}-value`;
  return [leaf, () => counter.n++ + 100000, () => next() < 0.5, () => null, () => "",
    () => Array.from({ length: 1 + Math.floor(next() * 3) }, () => generate(next, depth + 1, counter)),
    () => Object.fromEntries(Array.from({ length: 1 + Math.floor(next() * 4) }, () => [keys[Math.floor(next() * keys.length)]!, generate(next, depth + 1, counter)]))][pick]!();
}
function secretLeaves(value: unknown, under: boolean, out: (string | number | boolean)[]): void {
  if (Array.isArray(value)) value.forEach((child) => secretLeaves(child, under, out));
  else if (value && typeof value === "object") Object.entries(value).forEach(([key, child]) => secretLeaves(child, under || credential.has(key), out));
  else if (under && (typeof value === "string" ? value !== "" : typeof value === "number" || typeof value === "boolean")) out.push(value as string | number | boolean);
}
function credentialValues(value: unknown, out: unknown[]): void {
  if (Array.isArray(value)) value.forEach((child) => credentialValues(child, out));
  else if (value && typeof value === "object") Object.entries(value).forEach(([key, child]) => credential.has(key) ? out.push(child) : credentialValues(child, out));
}

test("hiding vendor secrets hides at least what main hid, for every value type, over 2000 random responses", () => {
  const next = random(20261223);
  for (let run = 0; run < 2000; run++) {
    const input = generate(next, 0, { n: 0 });
    const mainRedactor = new SecretRedactor();
    const before = JSON.stringify(mainRedactor.value(withoutCredentials(structuredClone(input), mainRedactor)));
    const redactor = new SecretRedactor();
    const after = redactor.value(new VendorSecrets(redactor, false).apply(structuredClone(input)));
    const leaves: (string | number | boolean)[] = [];
    secretLeaves(input, false, leaves);
    for (const leaf of leaves) if (typeof leaf === "string") {
      expect(JSON.stringify(after)).not.toContain(leaf);
      expect(before).not.toContain(leaf);
    }
    const shown: unknown[] = [];
    credentialValues(after, shown);
    for (const value of shown) expect([null, "", "***redacted***"]).toContain(value);
  }
});

test("redaction of encoded forms stays linear in the text length", () => {
  const redactor = new SecretRedactor();
  redactor.add("synthetic-secret-sentinel");
  const time = (size: number) => { const text = "A".repeat(size); const start = performance.now(); redactor.text(text); return performance.now() - start; };
  time(1000);
  expect(time(2_000_000)).toBeLessThan(Math.max(50, time(200_000) * 40));
});

test("values shorter than eight characters register no encoded forms, so ordinary output survives", () => {
  const redactor = new SecretRedactor();
  redactor.add("abcdefg");
  expect(redactor.text(Buffer.from("abcdefg").toString("base64"))).toBe(Buffer.from("abcdefg").toString("base64"));
});
