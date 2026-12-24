import { afterEach, expect, test } from "vitest";
import { catalogue, commandEffect } from "../src/catalogue.js";
import { prepareWrite } from "../src/cli.js";
import { SecretRedactor } from "../src/redact.js";
import { targetRule } from "../src/targets.js";
import { localFixture } from "./support/local-cli.js";
import { response, token } from "./support/fake-pm-cloud.js";
import type { HttpRequest } from "../src/transport.js";

const uuid = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const lead = uuid(900), group = uuid(901);
const ids = (count: number) => Array.from({ length: count }, (_, index) => uuid(index + 1));
const computers = "Provide 1 to 20 distinct computer UUIDs or a supported filter selection";
const groups = "Provide 1 to 20 distinct group UUIDs";
const apps = "Provide a target UUID and, for app removal, 1 to 20 distinct application UUIDs";

// Every write that takes several targets, with 0.1.8's refusal, its help text and where the sent body lists the targets.
type Entry = { before?: string[]; flags?: string[]; refusal: string; help?: string; sent: (body: any) => unknown };
const multiTarget: Record<string, Entry> = {
  "computer authorise": { refusal: computers, help: "provide 1-20 explicit computer UUIDs", sent: (body) => body.computerIds },
  "computer reject": { refusal: computers, help: "(maximum 20)", sent: (body) => body.computerIds },
  "computer archive": { refusal: computers, help: "(maximum 20)", sent: (body) => body.computerIds },
  "computer unarchive": { refusal: computers, help: "(maximum 20)", sent: (body) => body.computerIds },
  "computer delete": { refusal: computers, sent: (body) => body.computerIds },
  "computer deactivate": { refusal: computers, sent: (body) => body.computerIds },
  "group assign-policy": { flags: ["--revision", lead], refusal: groups, help: "limited to 20", sent: (body) => body.groupIds },
  "group clear-policy": { refusal: groups, help: "limited to 20", sent: (body) => body.groupIds },
  "group add-computers": { before: [lead], refusal: computers, help: "limited to 20", sent: (body) => body.computerIds },
  "group remove-computers": { refusal: computers, help: "limited to 20", sent: (body) => body.selectionComputerIds },
  "policy app remove": { before: [lead], flags: ["--os", "windows", "--app-group", group], refusal: apps, help: "1-20 application UUIDs", sent: (body) => body.applicationData.applicationGroups.edit[0].applications.delete },
};
const commands = Object.entries(multiTarget);
const run = (command: string, count: number) => { const { before = [], flags = [] } = multiTarget[command]!; return [...command.split(" "), ...before, ...ids(count), ...flags]; };

const samples: Record<string, string> = { "--revision": lead, "--os": "windows", "--app-group": group, "--file": "input.json", "--name": "example", "--decision": "approve", "--by": "example", "--computer": lead, "--user": "example" };
test("the table names every write that accepts several targets", () => {
  const accepts = (command: string, count: number) => {
    const flags: Record<string, string> = catalogue[command as keyof typeof catalogue].flags;
    const known = Object.entries(samples).filter(([flag]) => flags[flag.slice(2)]?.startsWith("Filter ") === false);
    try { return prepareWrite(command, ids(count), new Map(known), new SecretRedactor(), targetRule(false)) !== undefined; } catch { return false; }
  };
  const writes = Object.keys(catalogue).filter((command) => commandEffect(command) === "write");
  // A write that refuses every count needs a sample value for its required flags before it can be judged.
  expect(writes.filter((command) => ![0, 1, 2].some((count) => accepts(command, count)))).toEqual([]);
  expect(writes.filter((command) => accepts(command, 3)).sort()).toEqual(Object.keys(multiTarget).sort());
});

const fixtures: ReturnType<typeof localFixture>[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });
function fixture(env: Record<string, string>) {
  const f = localFixture(); fixtures.push(f);
  Object.assign(f.env, { XDG_STATE_HOME: f.directory, ...env });
  f.profile.profiles.example.writes = { allowWrites: true, allowDeletes: true, operations: Object.keys(multiTarget).map((command) => command.replaceAll(" ", ".")) };
  f.save();
  return f;
}
function cloud() {
  const calls: { method: string; body?: string | Buffer }[] = [];
  const request: HttpRequest = async (url, { method, body }) => {
    if (url.pathname.endsWith("/token")) return response(token);
    calls.push({ method, body });
    const path = url.pathname;
    if (method !== "GET") return path.includes("/PolicyEditor/") ? response({ revisionId: lead }) : path.endsWith("/UnassignComputers") ? response([lead]) : response(lead);
    if (path.endsWith("/ApplicationGroups")) return response([{ id: group, applications: ids(25).map((id) => ({ id })) }]);
    return response({ id: path.split("/").at(-1), policyId: null });
  };
  return { request, calls };
}
const hosted = [["the write log", { BEYONDTRUST_AXI_WRITE_LOG: "writes.log" }], ["BEYONDTRUST_AXI_HOSTED=1", { BEYONDTRUST_AXI_HOSTED: "1" }]] as const;

async function send(env: Record<string, string>, command: string, count: number) {
  const f = fixture(env), args = run(command, count), api = cloud();
  const preview = await f.run(args, {}, api);
  expect(preview.data.status, preview.output).toBe("preview");
  const deletion = preview.data.deleteConfirmation as string | undefined;
  const sent = await f.run([...args, "--execute", "--confirm", preview.data.confirmation as string, ...(deletion ? ["--confirm-delete", deletion] : [])], {}, api);
  expect(sent.data.status, sent.output).toBe("sent");
  const writes = api.calls.filter(({ method }) => method !== "GET");
  expect(writes).toHaveLength(1);
  expect(multiTarget[command]!.sent(JSON.parse(writes[0]!.body as string))).toEqual(ids(count));
}

test.each(commands)("hosted %s sends 20 targets and refuses 21 before any request, as 0.1.8", async (command, { refusal }) => {
  await send(hosted[0][1], command, 20);
  for (const [, env] of hosted) for (const extra of [[], ["--execute", "--confirm", "example"]]) {
    const api = cloud();
    const refused = await fixture(env).run([...run(command, 21), ...extra], {}, api);
    expect(refused.code).toBe(2);
    expect(refused.data).toEqual({ error: { code: "VALIDATION_ERROR", message: refusal }, help: ["Run the command with --help"] });
    expect(api.calls).toEqual([]);
  }
});

test.each(commands)("outside hosted runs %s sends 21 targets", async (command) => { await send({}, command, 21); });

test("only hosted help names the limit", async () => {
  for (const [command, { help }] of commands) {
    const args = [...command.split(" "), "--help"];
    if (help) expect((await fixture(hosted[1][1]).run(args)).output, command).toContain(help);
    expect((await fixture({}).run(args)).output, command).not.toMatch(/1-20|maximum 20|limited to 20/);
  }
  expect((await fixture(hosted[1][1]).run(["--help"])).output).toContain("limited to 20");
});

test("an invalid hosted marker still prints the normal help", async () => {
  for (const args of [["--help"], ["computer", "archive", "--help"]]) {
    const result = await fixture({ BEYONDTRUST_AXI_HOSTED: "yes" }).run(args);
    expect(result.code).toBe(0);
    expect(result.output).toBe((await fixture({}).run(args)).output);
  }
});

test.each(hosted)("a hosted filter selection marked by %s has no limit", async (_name, env) => {
  const api = cloud();
  const request: HttpRequest = async (url, options) => url.pathname.endsWith("/v3/Computers")
    ? response({ pageNumber: 1, pageSize: 20, totalRecordCount: 500, data: ids(20).map((id) => ({ id, host: "example" })) }) : api.request(url, options);
  expect((await fixture(env).run(["computer", "delete", "--host", "example"], {}, { request })).data).toMatchObject({ status: "preview", preview: { count: 500 } });
});
