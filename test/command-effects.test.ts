import { readFileSync, readdirSync } from "node:fs";
import { afterEach, expect, test } from "vitest";
import { catalogue, commandEffect } from "../src/catalogue.js";
import { localFixture } from "./support/local-cli.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";

const fixtures: ReturnType<typeof localFixture>[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });

test("publishes one effect per command and labels every confirmed command a write", () => {
  const published = (JSON.parse(readFileSync("inventory/commands.json", "utf8")) as { commands: { command: string; effect: string }[] }).commands;
  expect(published.map(({ command }) => command)).toEqual(Object.keys(catalogue));
  for (const { command, effect } of published) {
    expect(effect, command).toBe(commandEffect(command));
    expect(effect === "write", command).toBe(Object.hasOwn(catalogue[command as keyof typeof catalogue].flags, "execute"));
  }
  expect(commandEffect("computer list")).toBe("read");
  expect(commandEffect("computer authorise")).toBe("write");
  expect(commandEffect("profile list")).toBe("local");
  expect(commandEffect("a future command")).toBe("write");
});

test("help reports the effect", async () => {
  const f = localFixture(); fixtures.push(f);
  expect((await f.run(["computer", "archive", "--help"], {}, fakeCloud())).data).toMatchObject({ command: "computer archive", effect: "write" });
  expect((await f.run(["computer", "list", "--help"], {}, fakeCloud())).data).toMatchObject({ command: "computer list", effect: "read" });
});

test("sends more than twenty explicit computers because the vendor sets no maximum, and passes on the vendor's refusal", async () => {
  const f = localFixture(); fixtures.push(f);
  f.env.XDG_STATE_HOME = f.directory;
  f.profile.profiles.example.writes = { allowWrites: true, allowDeletes: false, operations: ["computer.archive"] };
  f.save();
  const ids = Array.from({ length: 25 }, (_, index) => `00000000-0000-0000-0000-${String(index + 1).padStart(12, "0")}`);
  const reads = () => ids.map((id) => response({ id }));
  const args = ["computer", "archive", ...ids];
  const preview = await f.run(args, {}, fakeCloud(response(token), ...reads()));
  expect(preview.data.status).toBe("preview");
  const sent = fakeCloud(response(token), ...reads(), response("00000000-0000-0000-0000-000000000099", 201));
  expect((await f.run([...args, "--execute", "--confirm", preview.data.confirmation as string], {}, sent)).data).toMatchObject({ status: "sent" });
  expect(JSON.parse(sent.calls.at(-1)!.options.body as string)).toEqual({ computerIds: ids });

  const second = await f.run(args, {}, fakeCloud(response(token), ...reads()));
  const refused = fakeCloud(response(token), ...reads(), response({ title: "Forbidden" }, 403));
  const result = await f.run([...args, "--execute", "--confirm", second.data.confirmation as string], {}, refused);
  expect(result.data).toMatchObject({ error: { code: "API_FORBIDDEN" } });
  expect(refused.calls.filter((call) => call.options.method === "POST" && call.url.pathname.endsWith("/archive"))).toHaveLength(1);
  expect(readdirSync(f.directory)).toContain("beyondtrust-axi");
});
