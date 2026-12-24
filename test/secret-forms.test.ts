import { expect, test } from "vitest";
import { SecretRedactor } from "../src/redact.js";
import { readClient } from "../src/transport.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";

// The profile's own secret in every percent-escape case and base64 form.
// Synthetic values only, against a loopback fake.
const secret = "synthetic?client>secret/1 two";
let count = 0;
const mixed = (text: string) => text.replace(/%[0-9A-F]{2}/g, (escape) => count++ % 2 ? escape.toLowerCase() : escape);
const lower = (text: string) => text.replace(/%[0-9A-F]{2}/g, (escape) => escape.toLowerCase());
const cores = [0, 1, 2].map((pad) => Buffer.from(`${"x".repeat(pad)}${secret}tail`).toString("base64"));
const forms = (change: (text: string) => string) => [encodeURIComponent(secret), new URLSearchParams({ secret }).toString().slice(7), ...cores.map(encodeURIComponent)].map(change);

test.each([["lowercase", lower], ["mixed-case", mixed]])("hides %s percent escapes of the secret, plain and base64", (_name, change) => {
  const redactor = new SecretRedactor();
  redactor.add(secret);
  const text = forms(change).join(" | ");
  expect(text).toMatch(/%[0-9a-f]{2}/);
  expect(redactor.text(text)).not.toMatch(/%3[fFeE]|%2[fF]|synthetic|c3ludGhldGlj/);
});

test("hides JSON-escaped base64 forms and keeps working after more secrets are added", () => {
  const redactor = new SecretRedactor();
  redactor.add(secret);
  const escaped = cores[2]!.replaceAll("/", "\\/");
  expect(escaped).toContain("\\/Y2xpZW50");
  expect(redactor.text(escaped)).not.toContain("Y2xpZW50");
  redactor.add("synthetic-later-secret");
  expect(redactor.text("seen synthetic-later-secret")).toBe("seen ***redacted***");
});

test("hides a secret of 8 characters in base64, and a shorter one only in plain and encoded form", () => {
  const redactor = new SecretRedactor();
  redactor.add("eight888");
  redactor.add("seven77");
  expect(redactor.text(Buffer.from("eight888").toString("base64"))).toContain("***redacted***");
  expect(redactor.text(Buffer.from("seven77").toString("base64"))).toBe(Buffer.from("seven77").toString("base64"));
});

test("an API error reason hides the secret with mixed-case escapes", async () => {
  const profile = { name: "example", source: "sole" as const, host: "example.pm.beyondtrustcloud.com", clientId: "synthetic-client", clientSecret: { env: "SYNTHETIC_SECRET" }, downloads: { allow: false }, writes: { allowWrites: false, allowDeletes: false, operations: [] } };
  const api = readClient(profile, { clientId: "synthetic-client", clientSecret: secret }, new SecretRedactor(), fakeCloud(response(token), response({ title: `bad ${mixed(encodeURIComponent(secret))}` }, 400)));
  const message = await api.get("/v3/ActivityAudits").then(() => "", (caught: Error) => caught.message);
  expect(message).toContain("bad ***redacted***");
});

test.each(["%", "%2", "%2f", "%%", "100%a", "a%af"])("hides the secret right after %s, plain, percent-encoded and in encoded base64", (before) => {
  for (const key of ["abc?def/ghi+1:2", "2f?bar>key/1+2", "key10?a>b/c+d~"]) {
    const redactor = new SecretRedactor();
    redactor.add(key);
    for (const form of [key, encodeURIComponent(key), mixed(encodeURIComponent(key)), mixed(encodeURIComponent(Buffer.from(key).toString("base64")))]) {
      const shown = redactor.text(`x ${before}${form} ${before}`);
      expect(shown, `${before} ${form}`).toContain(`${before}***redacted***`);
      expect(shown).not.toContain(form.slice(3, -8));
    }
  }
});
