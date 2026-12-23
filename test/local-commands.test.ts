import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "vitest";
import { localFixture } from "./support/local-cli.js";

const fixtures: ReturnType<typeof localFixture>[] = [];
function fixture() { const f = localFixture(); fixtures.push(f); return f; }
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });

test.each([
  ["auth", "status", "--client-secret", "synthetic-argv-secret"],
  ["profile", "list", "--unknown"], ["home", "extra"],
  ["config", "path", "--full", "false"], ["config", "path", "--config"],
  ["auth", "status", "--profile", "example", "--profile", "example"],
  ["auth", "status", "--fields", "clientId"], ["email", "search", "--unknown"], ["constructor"], ["toString"],
  ["doctor", "--client-secret=synthetic-argv-secret"], ["doctor", "--fields", "token"], ["doctor", "extra"],
])("rejects invalid input before attempting config reads: %j", async (...args) => {
  const f = fixture();
  f.env.BEYONDTRUST_AXI_CONFIG = "/missing/config.json";
  const result = await f.run(args as string[]);
  expect(result.code).toBe(2);
  expect(result.data).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  expect(result.output).not.toContain("synthetic-argv-secret");
});

test("config path and command help do not require a readable configuration", async () => {
  const f = fixture();
  f.env.BEYONDTRUST_AXI_CONFIG = "/missing/config.json";
  expect((await f.run(["config", "path", "--fields", "config"])).data).toEqual({ config: "/missing/config.json" });
  expect((await f.run(["auth", "status", "--help"])).data).toMatchObject({ command: "auth status" });
});

test("command descriptions are trimmed and generated references end each with one period", async () => {
  const commands = (await fixture().run(["--help"])).data.commands as { command: string; description: string }[];
  expect(commands.filter(({ description }) => description !== description.trim()).map(({ command }) => command)).toEqual([]);
  for (const path of ["docs/commands.md", "skills/beyondtrust-axi/SKILL.md"]) {
    expect(readFileSync(new URL(`../${path}`, import.meta.url), "utf8").split("\n").filter((line) => /(?:\.|\s)\.$/.test(line))).toEqual([]);
  }
});

test("unknown flags are named without echoing attached credential values", async () => {
  const f = fixture();
  const result = await f.run(["auth", "status", "--client-secret=synthetic-argv-secret"]);
  expect(result.data).toMatchObject({ error: { code: "VALIDATION_ERROR", message: "Unknown or duplicate flag --client-secret" } });
  expect(result.output).not.toContain("synthetic-argv-secret");
});
