import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";
import { SecretRedactor } from "../src/redact.js";
import { VendorSecrets } from "../src/resource-reads.js";
import { readClient } from "../src/transport.js";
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

const breaking = "synthetic/secret sentinel";
const encoded = encodeURIComponent(breaking);
function reader(clientSecret = breaking) {
  const redactor = new SecretRedactor();
  redactor.add(clientSecret);
  const secrets = new VendorSecrets(redactor, false, true);
  return { redactor, answer: (value: unknown) => { redactor.beginAnswer(); secrets.apply(value); } };
}

test("a returned secret that holds the client secret is hidden where that part is encoded, as in 0.1.8", () => {
  const { redactor, answer } = reader();
  answer({ password: `${breaking}tail/9 z` });
  expect(redactor.text(`seen ${encoded}tail/9 z.`)).toBe("seen ***redacted***.");
});

test("a later answer does not change how an earlier one is hidden", () => {
  const { redactor, answer } = reader();
  answer({ name: `https://svc:${breaking}vendor%2F77-and-a-longer-tail@h.example/` });
  answer({ name: "https://svc:vendor%2F77@h.example/" });
  answer({ name: "example" });
  expect(redactor.text(`seen ${encoded}vendor/77-and-a-longer-tail.`)).toBe("seen ***redacted***.");
});

test("a value hidden late still completes a longer one, as in 0.1.8", () => {
  const { redactor, answer } = reader();
  answer({ password: `ab${breaking}`, name: "https://svc:vendorpw77@h.example/" });
  expect(redactor.text("seen abvendorpw77.")).toBe("seen ***redacted***.");
});

test("a write result is read with the secrets of the answer before it", async () => {
  const redactor = new SecretRedactor(), secrets = new VendorSecrets(redactor, false, true);
  const profile = { name: "example", source: "sole" as const, host: "example.pm.beyondtrustcloud.com", clientId: "synthetic-client", clientSecret: { env: "SYNTHETIC_SECRET" } };
  const cloud = fakeCloud(response(token), response({ id, password: "returned/first value" }), response({ id, displayName: "https://svc:vendorpw77returned/first value@h.example/" }));
  const api = readClient(profile, { clientId: "synthetic-client", clientSecret: secret }, redactor, cloud, { targets: 1, secrets, refusals: "fixed" });
  secrets.apply(await api.get(`/scim/v3/users/${id}`));
  expect(await api.write(`/scim/v3/users/${id}`, {}, { method: "PUT" })).toEqual({ id, displayName: "https://svc:***redacted***@h.example/" });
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

test("a link password is also hidden decoded when known values surround the link", () => {
  const known = "6zJGXQ=h8Ax6U";
  const { redactor, answer } = reader(known);
  redactor.add(`synthetic-client:${known}`, false);
  answer({ name: `https://u:6zJGXQ%3dh8Ax6UMZnK@synthetic-client:${known}/p` });
  expect(redactor.text(`${known}MZnK`)).toBe("***redacted***");
  answer({ name: `https://u:broken%zz%3dpart@synthetic-client:${known}/p` });
  expect(redactor.text("broken%zz%3dpart")).toBe("***redacted***");
});

test("a value that begins or ends inside a hidden place hides that place whole and nothing after it", () => {
  const redactor = new SecretRedactor();
  for (const value of ["7", "***abc", "xyz***"]) redactor.add(value);
  expect(redactor.text("1 7abc 2 xyz7 3 xyz7abc 4")).toBe("1 ***redacted*** 2 ***redacted*** 3 ***redacted*** 4");
});

test("places after a hidden one are found where they stand in the original", () => {
  const redactor = new SecretRedactor();
  for (const value of ["long-secret-value", "ab", "***cd", "***7", "z"]) redactor.add(value);
  expect(redactor.text("ab, long-secret-value, abcd, z7 z")).toBe("***redacted***, ***redacted***, ***redacted***, ***redacted*** ***redacted***");
});

// Artium starts the tool with a 128 MiB heap. The finished output is hidden again, as the command does.
test.each([["one", 1], ["many", 100], ["digits", 1_740_000], ["touching", 2_000_000], ["letters", 1_000_000]])("hides large text within a 128 MiB heap: %s, %i places", (name, hidden) => {
  const child = spawnSync(process.execPath, ["--max-old-space-size=128", fileURLToPath(new URL("./support/large-text.ts", import.meta.url)), name], { encoding: "utf8", timeout: 50_000 });
  expect(child.stdout.trim(), child.stderr.slice(-300)).toBe(String(hidden));
}, 60_000);
