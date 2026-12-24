import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "vitest";
import { localFixture } from "./support/local-cli.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";

// A hosted run without showSecrets prints SCIM reads byte for byte as 0.1.8.
// The fixture holds 0.1.8's output for the same commands and answers.
const id = "00000000-0000-4000-8000-000000000001";
const scim = (Resources: unknown[]) => ({ Resources, startIndex: 1, totalResults: Resources.length, itemsPerPage: Resources.length });
const users = scim([{ id, userName: "example", password: "vendor-scim-password" }, { id, userName: "other", password: null }]);
const user = { id, userName: "example", password: "vendor-scim-password" };
const earlier = readFileSync(new URL("./fixtures/hosted-scim-0.1.8.jsonl", import.meta.url), "utf8").trimEnd().split("\n")
  .map((line) => JSON.parse(line) as { args: string[]; code: number; output: string });
const fixtures: ReturnType<typeof localFixture>[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });

function fixture(env: Record<string, string>, showSecrets?: boolean) {
  const f = localFixture();
  fixtures.push(f);
  Object.assign(f.env, env);
  if (showSecrets !== undefined) { f.profile.profiles.example.showSecrets = showSecrets; f.save(); }
  return f;
}
const answer = (args: string[]) => fakeCloud(response(token), response(args.includes("show") ? user : users));

test.each([["the write log", { BEYONDTRUST_AXI_WRITE_LOG: "writes.log" }], ["BEYONDTRUST_AXI_HOSTED=1", { BEYONDTRUST_AXI_HOSTED: "1" }]])(
  "a hosted run marked by %s without showSecrets prints SCIM reads as 0.1.8", async (_name, env) => {
    expect(earlier.length).toBeGreaterThan(4);
    for (const { args, code, output } of earlier) {
      const result = await fixture(env).run(args, {}, answer(args));
      expect({ args, code: result.code, output: result.output }).toEqual({ args, code, output });
    }
  });

test.each([
  ["hosted, showSecrets false", { BEYONDTRUST_AXI_HOSTED: "1" }, false, "***redacted***", true],
  ["hosted, showSecrets true", { BEYONDTRUST_AXI_HOSTED: "1" }, true, "vendor-scim-password", false],
  ["outside hosted, no setting", {}, undefined, "***redacted***", true],
  ["outside hosted, showSecrets true", {}, true, "vendor-scim-password", false],
] as const)("%s keeps the password column and lets --fields select it", async (_name, env, showSecrets, shown, notice) => {
  const list = await fixture(env, showSecrets).run(["scim", "user", "list"], {}, answer([]));
  expect(list.data.data).toEqual([{ id, userName: "example", password: shown }, { id, userName: "other", password: null }]);
  expect(JSON.stringify(list.data.help).includes("Secret values returned by the API are hidden")).toBe(notice);
  const selected = await fixture(env, showSecrets).run(["scim", "user", "list", "--fields", "userName,password"], {}, answer([]));
  expect(selected.code).toBe(0);
  expect(selected.data.data).toEqual([{ userName: "example", password: shown }, { userName: "other", password: null }]);
});

test("an invalid BEYONDTRUST_AXI_HOSTED value fails closed", async () => {
  const result = await fixture({ BEYONDTRUST_AXI_HOSTED: "yes" }).run(["scim", "user", "list"], {}, answer([]));
  expect(result.code).not.toBe(0);
  expect(result.output).toContain("Hosted marker must be 1, true, 0 or false");
});

test("a hosted environment profile without BEYONDTRUST_AXI_SHOW_SECRETS reads as 0.1.8, and with it follows the setting", async () => {
  const env = { BEYONDTRUST_AXI_HOSTED: "1", BEYONDTRUST_AXI_HOST: "example.pm.beyondtrustcloud.com", BEYONDTRUST_AXI_CLIENT_ID: "synthetic-client", BEYONDTRUST_AXI_CLIENT_SECRET: "synthetic-secret-sentinel" };
  const earlierRead = await fixture(env).run(["scim", "user", "show", "--id", id], {}, answer(["show"]));
  expect(earlierRead.data.data).toEqual({ id, userName: "example" });
  const hidden = await fixture({ ...env, BEYONDTRUST_AXI_SHOW_SECRETS: "false" }).run(["scim", "user", "show", "--id", id], {}, answer(["show"]));
  expect(hidden.data.data).toEqual({ id, userName: "example", password: "***redacted***" });
});
