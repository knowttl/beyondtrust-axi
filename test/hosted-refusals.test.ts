import { afterEach, expect, test } from "vitest";
import { localFixture } from "./support/local-cli.js";
import { fakeCloud, response, token } from "./support/fake-pm-cloud.js";

const id = "00000000-0000-4000-8000-000000000001";
const reason = "vendor-only reason with synthetic-vendor-secret";
const fixtures: ReturnType<typeof localFixture>[] = [];
afterEach(() => { for (const f of fixtures.splice(0)) f.cleanup(); });

async function refusedWrite(env: Record<string, string>, showSecrets: boolean | undefined, status: number, field: string) {
  const f = localFixture(); fixtures.push(f);
  Object.assign(f.env, { XDG_STATE_HOME: f.directory, ...env });
  Object.assign(f.profile.profiles.example, { writes: { allowWrites: true, allowDeletes: false, operations: ["computer.archive"] }, ...(showSecrets === undefined ? {} : { showSecrets }) });
  f.save();
  const args = ["computer", "archive", id];
  const preview = await f.run(args, {}, fakeCloud(response(token), response({ id })));
  let read = false;
  const answer = response({ [field]: reason }, status);
  const body = (async function* () { read = true; yield* answer.body; })();
  const result = await f.run([...args, "--execute", "--confirm", preview.data.confirmation as string], {}, fakeCloud(response(token), response({ id }), { ...answer, body }));
  return { result, read };
}
const earlier = {
  401: { error: { code: "AUTH_FAILED", message: "The API rejected authentication; the API account may lack access to the Management API" }, help: ["Enable Management API access for the API account in the tenant"] },
  403: { error: { code: "API_FORBIDDEN", message: "The API account lacks permission" }, help: ["Check the API account permissions"] },
};
const refusals = ([401, 403] as const).flatMap((status) => ["message", "detail", "title"].map((field) => [status, field] as const));

test.each(refusals)("a hosted write refused with HTTP %i keeps 0.1.8's text and never reads the vendor's %s", async (status, field) => {
  for (const [env, showSecrets] of [[{ BEYONDTRUST_AXI_WRITE_LOG: "writes.log" }, undefined], [{ BEYONDTRUST_AXI_HOSTED: "1" }, undefined], [{ BEYONDTRUST_AXI_HOSTED: "1" }, false]] as const) {
    const { result, read } = await refusedWrite(env, showSecrets, status, field);
    expect(result.data).toEqual(earlier[status]);
    expect(result.code).toBe(1);
    expect(read).toBe(false);
  }
});

test.each(refusals)("outside hosted runs, or hosted with showSecrets, HTTP %i passes on the vendor's %s", async (status, field) => {
  for (const [env, showSecrets] of [[{}, undefined], [{ BEYONDTRUST_AXI_HOSTED: "1" }, true]] as const) {
    const { result } = await refusedWrite(env, showSecrets, status, field);
    expect(result.data).toMatchObject({ error: { message: `The API refused the write with HTTP ${status} and nothing was changed: ${reason}` } });
  }
});
