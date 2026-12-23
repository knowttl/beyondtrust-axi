import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { localFixture } from "./support/local-cli.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";
import type { HttpResponse } from "../src/transport.js";

// Synthetic fixtures cite inventory/swagger.json: GET /v3/Computers/{id}, POST /v3/Computers/archive,
// GET /v3/Groups/{id}, DELETE /v3/Groups/{id}, GET /v3/Policies/{id}, GET /v3/Policies/{id}/AssignedGroups,
// DELETE /v3/Policies/{id} and GET /v3/File/download/GetYamlApiDefinitionFile.
const id = "00000000-0000-0000-0000-000000000001";
const fixtures: ReturnType<typeof localFixture>[] = [];
function fixture(profile: Record<string, unknown> = {}) {
  const f = localFixture();
  f.env.XDG_STATE_HOME = f.directory;
  Object.assign(f.profile.profiles.example, profile);
  f.save(); fixtures.push(f);
  return f;
}
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });
const computer = () => response({ id, name: "example", endpointInformation: { systemDnsHostName: "example" } });
const environment = { BEYONDTRUST_AXI_HOST: "example.pm.beyondtrustcloud.com", BEYONDTRUST_AXI_CLIENT_ID: "synthetic-client", BEYONDTRUST_AXI_CLIENT_SECRET: "synthetic-env-secret" };
const hosted = (f: ReturnType<typeof localFixture>) => { f.env.BEYONDTRUST_AXI_WRITE_LOG = join(f.directory, "writes.log"); };
const bytes = (): HttpResponse => ({ status: 200, headers: new Headers({ "content-type": "application/octet-stream" }), body: (async function* () { yield Buffer.from("bytes"); })() });

async function archive(f: ReturnType<typeof localFixture>, answer: HttpResponse = response(id, 201)) {
  const args = ["computer", "archive", id];
  const preview = await f.run(args, {}, fakeCloud(response(token), computer()));
  if (preview.data.status !== "preview") return { preview, sent: undefined, cloud: undefined };
  const cloud = fakeCloud(response(token), computer(), answer);
  return { preview, sent: await f.run([...args, "--execute", "--confirm", preview.data.confirmation as string], {}, cloud), cloud };
}

test.each([
  ["a file profile with no setting", {}, {}],
  ["allowWrites true without a list", { writes: { allowWrites: true } }, {}],
  ["an environment profile with no setting", {}, environment],
  ["an explicit read-only false", {}, { BEYONDTRUST_AXI_READ_ONLY: "false" }],
])("%s allows writes, still through preview and exact confirmation", async (_name, profile, env) => {
  const f = fixture(profile);
  Object.assign(f.env, env);
  const { preview, sent } = await archive(f);
  expect(preview.data).toMatchObject({ status: "preview", confirmation: expect.any(String) });
  expect(sent?.data).toMatchObject({ status: "sent", operation: "computer.archive", auditId: expect.any(String) });
  expect(readdirSync(join(f.directory, "beyondtrust-axi", "writes"))).toHaveLength(1);
  expect((await f.run(["auth", "status"])).data).toMatchObject({ readOnly: false });
});

test.each([
  ["read-only override", { writes: { allowWrites: true } }, { BEYONDTRUST_AXI_READ_ONLY: "true" }, /BEYONDTRUST_AXI_READ_ONLY/],
  ["read-only override on an environment profile", {}, { ...environment, BEYONDTRUST_AXI_READ_ONLY: "1" }, /BEYONDTRUST_AXI_READ_ONLY/],
  ["allowWrites false", { writes: { allowWrites: false } }, {}, /allowWrites is false/],
  ["an operations list without the operation", { writes: { operations: ["computer.reject"] } }, {}, /Add "computer.archive"/],
  ["an empty operations list", { writes: { allowWrites: true, operations: [] } }, {}, /writes.operations is empty/],
  ["hosting without a setting", {}, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, /hosted run/],
  ["hosting with allowWrites but no list", { writes: { allowWrites: true } }, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, /hosted run/],
  ["hosting an environment profile", {}, { ...environment, BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, /hosted run/],
])("%s refuses writes before network access and names the setting", async (_name, profile, env, hint) => {
  const f = fixture(profile);
  Object.assign(f.env, env);
  const cloud = fakeCloud();
  const result = await f.run(["computer", "archive", id], {}, cloud);
  expect(result.data).toMatchObject({ error: { code: "WRITES_DISABLED" }, help: [expect.stringMatching(hint)] });
  expect(cloud.calls).toHaveLength(0);
  expect((await f.run(["auth", "status"])).data).toMatchObject({ readOnly: !(profile as { writes?: { operations?: string[] } }).writes?.operations?.length });
});

test("an operations list keeps exactly its operations", async () => {
  const f = fixture({ writes: { operations: ["computer.archive"] } });
  expect((await archive(f)).sent?.data).toMatchObject({ status: "sent" });
  expect((await f.run(["computer", "reject", id], {}, fakeCloud())).data).toMatchObject({ error: { code: "WRITES_DISABLED" } });
});

test.each([
  ["no setting", {}, {}, "preview"],
  ["an environment profile", {}, environment, "preview"],
  ["allowDeletes true with a list", { writes: { operations: ["group.delete"], allowDeletes: true } }, {}, "preview"],
  ["allowDeletes false", { writes: { allowDeletes: false } }, {}, "DELETES_DISABLED"],
  ["a list without allowDeletes, as before", { writes: { allowWrites: true, operations: ["group.delete"] } }, {}, "DELETES_DISABLED"],
  ["hosting without a setting", {}, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, "WRITES_DISABLED"],
  ["hosting without allowDeletes", { writes: { allowWrites: true, operations: ["group.delete"] } }, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, "DELETES_DISABLED"],
  ["the shape Artium passes for an allowed delete", { downloads: { allow: false }, writes: { allowWrites: true, operations: ["group.delete"], allowDeletes: true } }, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log", BEYONDTRUST_AXI_READ_ONLY: "false" }, "preview"],
])("group delete with %s", async (_name, profile, env, outcome) => {
  const f = fixture(profile);
  Object.assign(f.env, env);
  const cloud = fakeCloud(response(token), response({ id, name: "example" }));
  const result = await f.run(["group", "delete", id], {}, outcome === "preview" ? cloud : fakeCloud());
  if (outcome === "preview") expect(result.data).toMatchObject({ status: "preview", deleteConfirmation: expect.any(String) });
  else expect(result.data).toMatchObject({ error: { code: outcome } });
});

test("policy delete --force needs policy.delete.force only when an operations list restricts the profile", async () => {
  const reads = () => fakeCloud(response(token), response({ id, name: "example" }), response([]));
  const open = fixture();
  expect((await open.run(["policy", "delete", id, "--force"], {}, reads())).data).toMatchObject({ status: "preview", preview: { force: true } });
  const listed = fixture({ writes: { operations: ["policy.delete"], allowDeletes: true } });
  expect((await listed.run(["policy", "delete", id, "--force"], {}, fakeCloud())).data).toMatchObject({ error: { code: "WRITES_DISABLED" }, help: [expect.stringContaining("policy.delete.force")] });
});

test.each([
  ["no setting", {}, {}, true],
  ["an environment profile", {}, environment, true],
  ["read-only, because a download only reads", {}, { BEYONDTRUST_AXI_READ_ONLY: "true" }, true],
  ["allow false", { downloads: { allow: false } }, {}, false],
  ["hosting without a setting", {}, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log" }, false],
  ["hosting with the allow Artium passes for transfers", { downloads: { allow: true }, writes: { allowWrites: false, allowDeletes: false, operations: [] } }, { BEYONDTRUST_AXI_WRITE_LOG: "/state/writes.log", BEYONDTRUST_AXI_READ_ONLY: "true" }, true],
])("downloads with %s", async (_name, profile, env, allowed) => {
  const f = fixture(profile);
  Object.assign(f.env, env);
  const out = join(f.directory, "definition.yaml");
  const cloud = allowed ? fakeCloud(response(token), bytes()) : fakeCloud();
  const result = await f.run(["api-definition", "download", "--out", out], {}, cloud);
  if (allowed) expect(result.data).toMatchObject({ path: out, size: 5 });
  else {
    expect(result.data).toMatchObject({ error: { code: "DOWNLOADS_DISABLED" } });
    expect(cloud.calls).toHaveLength(0);
  }
  expect(existsSync(out)).toBe(allowed);
});

test.each([
  [401, "AUTH_FAILED"],
  [403, "API_FORBIDDEN"],
])("a write answered with HTTP %i is a definite failure that passes the API's reason on", async (status, code) => {
  const f = fixture();
  const { sent, cloud } = await archive(f, response({ title: "synthetic vendor reason", detail: "Role lacks Computer archive" }, status));
  expect(sent?.code).toBe(1);
  expect(sent?.data).toMatchObject({ error: { code, message: `The API refused the write with HTTP ${status} and nothing was changed: Role lacks Computer archive` } });
  expect(sent?.data.error).not.toHaveProperty("auditId");
  expect(cloud!.calls.filter((call) => call.options.method === "POST" && call.url.pathname.endsWith("/archive"))).toHaveLength(1);
});

test("a write refusal without a readable reason still reports a definite failure", async () => {
  const f = fixture();
  const { sent } = await archive(f, { status: 403, headers: new Headers(), body: (async function* () { yield Buffer.from("not json"); })() });
  expect(sent?.data).toMatchObject({ error: { code: "API_FORBIDDEN", message: "The API refused the write with HTTP 403 and nothing was changed" } });
});

test("a write refusal reason never echoes the tool's credential or token", async () => {
  const f = fixture();
  const { sent } = await archive(f, response({ detail: `rejected synthetic-secret-sentinel ${token.access_token}` }, 403));
  expect(sent?.data).toMatchObject({ error: { message: "The API refused the write with HTTP 403 and nothing was changed: rejected ***redacted*** ***redacted***" } });
  expect(sent?.output).not.toMatch(/synthetic-secret-sentinel|synthetic-access-token/);
});

const hidden = (result: { data: Record<string, unknown> }) => ((result.data.help as string[] | undefined) ?? []).filter((line) => line.includes("showSecrets"));
const returned = { id, azureAdClientSecret: "synthetic-returned-secret", authRequestPassword: 987654, reputationIntegrationApiKey: { raw: "synthetic-nested-secret" }, note: "synthetic-returned-secret" };

test("a write result hides vendor secrets of every type by default and says once how to show them", async () => {
  const f = fixture();
  const { sent } = await archive(f, response(returned, 200));
  expect(sent?.data).toMatchObject({ status: "sent", result: { id, azureAdClientSecret: "***redacted***", authRequestPassword: "***redacted***", reputationIntegrationApiKey: "***redacted***", note: "***redacted***" } });
  expect(sent?.output).not.toMatch(/synthetic-returned-secret|synthetic-nested-secret|987654/);
  expect(hidden(sent!)).toHaveLength(1);
});

test("a write result shows vendor secrets when the profile turns showSecrets on", async () => {
  const f = fixture({ showSecrets: true });
  const { sent } = await archive(f, response(returned, 200));
  expect(sent?.data).toMatchObject({ status: "sent", result: returned });
  expect(hidden(sent!)).toHaveLength(0);
});

test("base64 and base64url forms of the tool's client secret, token and Basic pair are redacted, also inside longer text", async () => {
  const f = fixture();
  const secret = f.env.SYNTHETIC_SECRET!;
  const clientId = f.profile.profiles.example.clientId as string;
  const forms = [secret, token.access_token, `${clientId}:${secret}`].flatMap((value) => [0, 1, 2].flatMap((pad) => {
    const encoded = Buffer.from(`${"x".repeat(pad)}${value}tail`).toString("base64");
    return [encoded, encoded.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")];
  }));
  const { sent } = await archive(f, response({ detail: forms.join(" ") }, 403));
  expect(sent?.data).toMatchObject({ error: { code: "API_FORBIDDEN" } });
  const message = (sent?.data.error as { message: string }).message;
  for (const value of [secret, token.access_token, `${clientId}:${secret}`]) for (const offset of [0, 1, 2]) {
    const core = Buffer.concat([Buffer.alloc(offset), Buffer.from(value)]).toString("base64").slice(Math.ceil(offset * 8 / 6), Math.floor((offset + value.length) * 8 / 6));
    expect(message).not.toContain(core);
    expect(message).not.toContain(core.replaceAll("+", "-").replaceAll("/", "_"));
  }
  expect(message).toContain("***redacted***");
});
