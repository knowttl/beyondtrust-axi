import { afterEach, expect, test } from "vitest";
import { SecretRedactor } from "../src/redact.js";
import { localFixture } from "./support/local-cli.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";

const id = "00000000-0000-4000-8000-000000000001";
const secret = "synthetic-secret-sentinel";
const base64 = Buffer.from(secret).toString("base64").replace(/=+$/, "");
const fixtures: ReturnType<typeof localFixture>[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });

async function shown(env: Record<string, string>, clientSecret: string, name: string, description: string) {
  const f = localFixture(); fixtures.push(f);
  Object.assign(f.env, { ...env, SYNTHETIC_SECRET: clientSecret });
  return (await f.run(["group", "view", "--id", id], {}, fakeCloud(response(token), response({ id, name, description })))).data.data as { name: string; description: string };
}
const runs = [["hosted", { BEYONDTRUST_AXI_HOSTED: "1" }], ["not hosted", {}]] as const;

test.each(runs)("%s, a link password is found although the client secret's base64 precedes the link", async (_name, env) => {
  const row = await shown(env, secret, `${base64}https://svc:vendorpw77@h.example/`, "again vendorpw77");
  expect(row).toEqual({ id, name: "***redacted***https://svc:***redacted***@h.example/", description: "again ***redacted***" });
});

// 0.1.8 parsed links after replacing the client secret, so a secret that breaks a link did not stop it.
test.each(runs)("%s, a link password is found although the plain client secret breaks the link", async (_name, env) => {
  const breaking = "synthetic/secret sentinel";
  expect(await shown(env, breaking, `https://svc:vendorpw77${breaking}@h.example/`, `vendorpw77${encodeURIComponent(breaking)} vendorpw77`))
    .toEqual({ id, name: "https://svc:***redacted***@h.example/", description: "***redacted*** vendorpw77" });
  expect((await shown(env, breaking, `https://svc:vendorpw77@${breaking}/`, "again vendorpw77")).description).toBe("again ***redacted***");
  expect((await shown(env, breaking, `https://synthetic-client:${breaking}vendorpw77@h.example/`, "")).name).not.toContain("vendorpw77");
});

test.each(runs)("%s, a link password is found although the client ID and secret take the place of the link's host", async (_name, env) => {
  expect(await shown(env, secret, `https://svc:vendorpw77@synthetic-client:${secret}/`, "again vendorpw77"))
    .toEqual({ id, name: "https://svc:***redacted***@***redacted***/", description: "again ***redacted***" });
});

test("overlapping values are hidden as one range, whichever is longer", () => {
  const redactor = new SecretRedactor();
  redactor.add("abcdef");
  redactor.add("efgh");
  expect(redactor.text("1 abcdefgh 2 efghabcdef 3")).toBe("1 ***redacted*** 2 ***redacted******redacted*** 3");
});

test.each([["3n", "synthetic-secret-24-char"], ["3n+1", "synthetic-secret-25-chars"], ["3n+2", "synthetic-secret-26-charss"]])("hides the whole base64 of a client secret of length %s, with its last character and padding", (name, value) => {
  expect(value.length % 3).toBe(["3n", "3n+1", "3n+2"].indexOf(name));
  const redactor = new SecretRedactor();
  redactor.add(value);
  const padded = Buffer.from(value).toString("base64");
  for (const form of [padded, padded.replace(/=+$/, ""), Buffer.from(value).toString("base64url"), encodeURIComponent(padded), padded.replaceAll("=", "%3d")]) {
    expect(redactor.text(`<${form}> next`), form).toBe("<***redacted***> next");
  }
  for (const before of ["x", "xy"]) expect(redactor.text(`<${Buffer.from(before + value).toString("base64")}>`), before).toMatch(/^<[A-Za-z0-9]{1,3}\*\*\*redacted\*\*\*>$/);
  for (const tail of ["?", ">~~", "tail"]) {
    const joined = Buffer.from(value + tail).toString("base64");
    expect(redactor.text(`<${joined}>`), tail).toBe(`<***redacted***${joined.slice(Math.ceil(value.length * 8 / 6))}>`);
  }
});
