import { AxiError, runAxiCli } from "axi-sdk-js";
import { encode } from "@toon-format/toon";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { catalogue, commandEffect, DESCRIPTION, help, hostedCatalogue, resourceReads } from "./catalogue.js";
import { credentialStore, type CredentialContext } from "./profiles.js";
import { readClient, type TransportOptions } from "./transport.js";
import type { SecretRedactor } from "./redact.js";
import { z } from "zod";
import { aboutResponse, prepareResourceRead, SECRETS_HIDDEN, VendorSecrets } from "./resource-reads.js";
import { downloads, prepareDownload } from "./downloads.js";
import { computerWrites, prepareComputerWrite } from "./computer-writes.js";
import { groupWrites, prepareGroupWrite } from "./group-writes.js";
import { policyWrites, preparePolicyWrite } from "./policy-writes.js";
import { identityWrites, prepareIdentityWrite } from "./identity-writes.js";
import { jitWrites, prepareJitWrite } from "./jit-writes.js";
import { deletes, prepareDelete } from "./deletes.js";
import { coordinateWrite, requireDeletePermission, requireWritePermission, UnknownWriteOutcome } from "./writes.js";
import { targetRule, type TargetRule } from "./targets.js";
import { ResponseDiagnostics } from "./response-diagnostics.js";
import { setupHooks } from "./hooks.js";

export async function main(argv = process.argv.slice(2), options: { credentials?: CredentialContext; transport?: TransportOptions; stdout?: { write: (chunk: string) => unknown } } = {}): Promise<void> {
  const store = credentialStore(options.credentials);
  const diagnostics = new ResponseDiagnostics(store.redactor);
  await runAxiCli({
    description: DESCRIPTION, argv: ["local"], topLevelHelp: "", home: () => help(),
    stdout: { write: (chunk) => (options.stdout ?? process.stdout).write(store.redactor.text(chunk)) },
    formatError: (error) => ({
      output: `${encode(store.redactor.value(error instanceof AxiError
        ? { error: { code: error.code, message: error.message, ...diagnostics.forError(error), ...(error instanceof UnknownWriteOutcome ? { auditId: error.auditId } : {}) }, help: error.suggestions }
        : { error: { code: "CONFIG_INVALID", message: "Command could not complete" }, help: ["Check local configuration; run beyondtrust-axi config path"] }))}\n`,
      exitCode: error instanceof AxiError && error.code === "VALIDATION_ERROR" ? 2 : 1,
    }),
    commands: { local: () => localCommand(argv, store, { ...options.transport, diagnostics }) },
  });
}

export function prepareWrite(name: string, ids: string[], flags: Map<string, string>, redactor: SecretRedactor, targets: TargetRule) {
  return prepareDelete(name, ids, flags, targets) ?? prepareComputerWrite(name, ids, flags, targets) ?? prepareGroupWrite(name, ids, flags, targets) ?? preparePolicyWrite(name, ids, flags) ?? prepareIdentityWrite(name, ids, flags, redactor) ?? prepareJitWrite(name, ids, flags, redactor);
}

async function localCommand(argv: string[], store: ReturnType<typeof credentialStore>, transport?: TransportOptions): Promise<Record<string, unknown>> {
  // Help reads no profile, so an invalid hosted marker does not refuse it.
  const helpCatalogue = () => { try { return store.hosted() ? hostedCatalogue : catalogue; } catch { return catalogue; } };
  if (argv.length === 1 && argv[0] === "--help") return help(helpCatalogue());
  const implicitHome = !argv.length || argv[0]?.startsWith("--");
  const name = implicitHome ? "home" : Object.keys(catalogue).sort((a, b) => b.length - a.length).find((command) => command.split(" ").every((word, index) => argv[index] === word)) ?? "";
  const entry = Object.hasOwn(catalogue, name) ? catalogue[name as keyof typeof catalogue] : undefined;
  const usage = (message = "Unknown command, argument, duplicate or invalid flag"): never => { throw new AxiError(message, "VALIDATION_ERROR", [
    entry ? `Valid flags for ${name}: ${Object.keys(entry.flags).map((flag) => `--${flag}`).join(", ")}; run beyondtrust-axi ${name} --help`
      : `Valid commands: ${Object.keys(catalogue).join(", ")}`,
  ]); };
  if (!entry) return usage();
  let index = implicitHome ? 0 : name.split(" ").length;
  const definition = resourceReads[name];
  const writeIds: string[] = [];
  if (computerWrites[name] || groupWrites[name] || policyWrites[name] || identityWrites[name] || jitWrites[name] || deletes[name]) while (argv[index] !== undefined && !argv[index]!.startsWith("--")) writeIds.push(argv[index++]!);
  const downloadTemplate = downloads[name];
  const downloadId = downloadTemplate?.includes("{") && argv[index] !== undefined && !argv[index]!.startsWith("--") ? argv[index++] : undefined;
  let type: "user" | "role" | undefined;
  if (definition?.variants && argv[index] !== undefined && !argv[index]!.startsWith("--")) {
    const value = argv[index++];
    if (value !== "user" && value !== "role") return usage("Resource type must be user or role");
    type = value;
  }
  const flags = new Map<string, string>();
  for (; index < argv.length; index++) {
    const flag = argv[index]!;
    if (!flag.startsWith("--")) {
      if (name === "policy app remove") { writeIds.push(flag); continue; }
      usage();
    }
    if (!Object.hasOwn(entry.flags, flag.slice(2)) || flags.has(flag)) {
      const label = flag.split("=")[0]!;
      usage(/^--[A-Za-z][A-Za-z0-9-]*$/.test(label) ? `Unknown or duplicate flag ${label}` : undefined);
    }
    if (["--help", "--offline", "--full", "--all", "--execute", "--auto-assign", "--force", ...(name === "group create" ? ["--default"] : [])].includes(flag)) flags.set(flag, "true");
    else {
      const value = argv[++index];
      if (!value || value.startsWith("--")) usage();
      flags.set(flag, value!);
    }
  }
  if (flags.has("--help")) return { command: name, effect: commandEffect(name), ...helpCatalogue()[name as keyof typeof catalogue] };
  const hosted = store.hosted();
  const download = downloadTemplate ? prepareDownload(downloadTemplate, downloadId, flags.get("--out")) : undefined;
  const resourceRead = prepareResourceRead(name, flags, definition, type, usage, hosted);
  const write = prepareWrite(name, writeIds, flags, store.redactor, targetRule(hosted));
  const available = name === "setup hooks" ? ["integrations", "help"] : name === "auth status" ? ["profile", "source", "host", "origin", "clientSecret", "readOnly", "showSecrets"]
    : name === "profile list" ? ["profiles", "count", "config"] : name === "config path" ? ["config", "state"]
      : name === "about" ? ["versions"] : name === "task status" ? ["task"] : name === "doctor" ? ["profile", "host", "authentication", "api", "unverified"]
      : download ? ["path", "size", "sha256", "contentType"] : write ? ["status", "operation", "preview", "confirmation", ...(deletes[name] ? ["deleteConfirmation"] : []), "auditId", "result", "help"] : resourceRead?.fields ?? ["bin", "description", "status", "profiles", "count", "summary", "help"];
  // Resource reads validate --fields as row columns in prepareResourceRead.
  const fields = (resourceRead ? undefined : flags.get("--fields")?.split(",")) ?? available;
  const unknownField = fields.find((field) => !available.includes(field));
  if (unknownField !== undefined) usage(`Unknown field "${unknownField}"; valid fields: ${available.join(", ")}`);
  if (new Set(fields).size !== fields.length) usage();
  if (name === "task status" && !z.string().regex(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i).safeParse(flags.get("--id")).success) usage("task status requires --id <uuid>");
  const config = flags.get("--config");
  let result: Record<string, unknown>;
  let secrets: VendorSecrets | undefined;
  if (name === "setup hooks") result = setupHooks(flags.get("--agent"), flags.get("--directory"));
  else if (name === "auth status") result = store.status(config, flags.get("--profile"));
  else if (name === "profile list") result = store.list(config);
  else if (name === "config path") result = { config: store.configPath(config), state: store.statePath() };
  else if (write) {
    store.readOnly();
    const profile = store.select(store.load(config, true).config, flags.get("--profile"));
    const access = store.access(profile);
    requireWritePermission(access, write.operation);
    if (deletes[name]) requireDeletePermission(access);
    if (name === "policy delete" && flags.has("--force")) requireWritePermission(access, "policy.delete.force");
    secrets = new VendorSecrets(store.redactor, access.showSecrets, access.earlierSecrets);
    const client = readClient(profile, store.credentials(profile, true), store.redactor, transport, { targets: writeIds.length, secrets, refusals: access.refusals });
    result = await coordinateWrite({ operation: write.operation, execute: flags.has("--execute"), confirm: flags.get("--confirm"), confirmDelete: flags.get("--confirm-delete"), statePath: store.statePath(), redactor: store.redactor, prepare: () => write.prepare(client), send: client.write });
  }
  else if (download) {
    store.readOnly();
    const profile = store.select(store.load(config, true).config, flags.get("--profile"));
    const access = store.access(profile);
    if (!access.downloads) throw new AxiError("Downloads are disabled for this profile", "DOWNLOADS_DISABLED", [access.hosted
      ? "Hosted downloads use artium-axi download" : "downloads.allow is false in this profile. Remove it or set it to true"]);
    const client = readClient(profile, store.credentials(profile, true), store.redactor, transport);
    result = await download(client);
  }
  else if (resourceRead) {
    store.readOnly();
    const profile = store.select(store.load(config, true).config, flags.get("--profile"));
    const access = store.access(profile);
    const refusal = resourceRead.fieldRefusal && (access.earlierSecrets ? resourceRead.fieldRefusal.earlier : resourceRead.fieldRefusal.current);
    if (refusal) usage(refusal);
    secrets = new VendorSecrets(store.redactor, access.showSecrets, access.earlierSecrets);
    const client = readClient(profile, store.credentials(profile, true), store.redactor, transport);
    result = await resourceRead.run(client, JSON.stringify([store.configPath(config), profile.name, profile.host, profile.clientId]), store.redactor, transport?.diagnostics, secrets);
  }
  else if (["doctor", "about", "task status"].includes(name)) {
    store.readOnly();
    const profile = store.select(store.load(config, true).config, flags.get("--profile"));
    const client = readClient(profile, store.credentials(profile, true), store.redactor, transport);
    const data = await client.get(name === "task status" ? `/v3/Tasks/${flags.get("--id")}` : "/v3/About");
    const text = z.string().nullable().optional();
    const task = z.object({ id: z.string(), name: text, state: z.number().int().optional(), stateName: text, initiated: text, completed: text, completedWithErrors: z.boolean().nullable().optional() });
    const parsed = (name === "task status" ? task : aboutResponse).safeParse(data);
    if (!parsed.success) {
      transport?.diagnostics?.validationFailed(name !== "task status" && data && typeof data === "object" && !Array.isArray(data)
        ? parsed.error.issues.map((issue) => ({ ...issue, path: issue.path.slice(1) })) : parsed.error.issues);
      throw new AxiError("API response does not match the documented schema", "API_RESPONSE_INVALID", ["Check API compatibility"]);
    }
    result = name === "doctor" ? { profile: profile.name, host: profile.host, authentication: "verified for this run", api: "GET /v3/About succeeded",
      unverified: ["Token lifetime and rate limits are guide-only facts", "Live tenant compatibility requires commissioning through artium-axi"] }
      : name === "about" ? { versions: parsed.data } : { task: parsed.data };
  }
  else {
    const listed = store.list(config);
    let status = "not configured";
    let selected: ReturnType<typeof store.select> | undefined;
    try {
      selected = store.select(store.load(config, !flags.has("--offline")).config, flags.get("--profile"));
      status = `configured: ${selected.name} (${selected.host}); offline, API not checked`;
    } catch (error) { if (!(error instanceof AxiError) || error.code !== "PROFILE_REQUIRED") throw error; }
    const summary: Record<string, unknown>[] = [];
    if (selected && !flags.has("--offline")) {
      const client = readClient(selected, store.credentials(selected, true), store.redactor, { ...transport, startup: true });
      secrets = new VendorSecrets(store.redactor, store.access(selected).showSecrets, store.access(selected).earlierSecrets);
      for (const command of ["computer list", "group list", "policy list"]) {
        try {
          const read = prepareResourceRead(command, new Map([["--limit", "3"]]), resourceReads[command])!;
          const value = await read.run(client, JSON.stringify([store.configPath(config), selected.name, selected.host, selected.clientId]), store.redactor, transport?.diagnostics, secrets);
          summary.push({ resource: command.split(" ")[0], status: value.cursor ? "partial" : "complete", count: value.count, total: value.total,
            data: (value.data as Record<string, unknown>[]).map((row) => Object.fromEntries(["id", "name", "host"].filter((key) => row[key] !== undefined).map((key) => [key, row[key]]))),
            help: `Run beyondtrust-axi ${command}${selected.source === "env-profile" ? "" : ` --profile ${selected.name} --config '${store.configPath(config).replaceAll("'", "'\\''")}'`} --all` });
        } catch (error) {
          if (!(error instanceof AxiError)) throw error;
          summary.push({ resource: command.split(" ")[0], status: "failed", error: error.code, help: error.suggestions });
          process.exitCode = 1;
        }
      }
      status = summary.some((row) => row.status === "failed") ? "live: incomplete; see resource errors" : "live: read-only summary";
    }
    const executable = resolve(process.argv[1] ?? "bin/beyondtrust-axi.js");
    const home = homedir();
    result = { bin: executable.startsWith(`${home}/`) ? `~${executable.slice(home.length)}` : executable,
      description: DESCRIPTION, status, profiles: listed.profiles, count: listed.count, summary,
      help: ["Run beyondtrust-axi home --offline for local context without API access", "Run beyondtrust-axi auth status to validate local credentials", "Run beyondtrust-axi setup hooks to opt in to offline session context"] };
  }
  let truncated = false;
  const preview = (value: unknown): unknown => {
    if (typeof value === "string" && value.length > 500 && !flags.has("--full")) { truncated = true; return `${value.slice(0, 500)}... (truncated, ${value.length} chars total)`; }
    if (Array.isArray(value)) return value.map(preview);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, preview(child)]));
    return value;
  };
  // Previews omit send-only fields (auditId, result); sent results omit preview-only fields (preview, confirmation, deleteConfirmation).
  const projected = Object.fromEntries(fields.filter((field) => !(write && result[field] === undefined)).map((field) => [field, download || write ? store.redactor.value(result[field]) : preview(store.redactor.value(result[field]))]));
  if (truncated) projected.help = [...((projected.help as string[] | undefined) ?? []), "Repeat the command with --full to see complete strings"];
  if (secrets?.hidden) projected.help = [...((projected.help as string[] | undefined) ?? []), SECRETS_HIDDEN];
  return projected;
}
