import { resourceReadDefinition } from "./resource-reads.js";
import { downloads } from "./downloads.js";
import { computerWrites, computerWriteFilters } from "./computer-writes.js";
import { groupWrites } from "./group-writes.js";
import { policyWrites } from "./policy-writes.js";
import { identityWrites } from "./identity-writes.js";
import { jitWrites } from "./jit-writes.js";
import { deletes } from "./deletes.js";
import { HOSTED_TARGETS } from "./targets.js";
export const DESCRIPTION = "Inspect BeyondTrust PM Cloud Endpoint Privilege Management through guarded AXI commands";
const flags = { config: "Configuration file path (default: platform config directory)", profile: "Named file profile (default: selection precedence)", fields: "Comma-separated output fields (default: all)", full: "Show complete strings", help: "Show command help" };
export const resourceReads = Object.fromEntries(Object.entries({
  "computer list": "/v3/Computers",
  "computer view": "/v3/Computers/{id}",
  "computer command-log": "/v3/Computers/{id}/CommandLog",
  "computer logs": "/v3/Computers/{id}/Logs",
  "group list": "/v3/Groups",
  "group view": "/v3/Groups/{id}",
  "policy list": "/v3/Policies",
  "policy view": "/v3/Policies/{id}",
  "policy revisions": "/v3/Policies/{id}/Revisions",
  "policy assigned-groups": "/v3/Policies/{id}/AssignedGroups",
  "policy windows-application-groups": "/PolicyEditor/v3/Policy/{policyId}/Windows/ApplicationGroups",
  "policy macos-application-groups": "/PolicyEditor/v3/Policy/{policyId}/MacOS/ApplicationGroups",
  "user list": "/v3/Users",
  "user show": "/v3/Users/{id}",
  "role list": "/v3/Roles",
  "role show": "/v3/Roles/{id}",
  "global-role list": "/v3/GlobalRoles",
  "global-role show": "/v3/GlobalRoles/{id}",
  "domain list": "/v3/AcceptedDomains",
  "domain show": "/v3/AcceptedDomains/{id}",
  "api-account list": "/v3/ApiAccounts",
  "auth-provider show": "/v3/AuthenticationProvider",
  "scim resource-types": "/scim/v3/ResourceTypes",
  "scim schemas": "/scim/v3/Schemas",
  "scim config": "/scim/v3/ServiceProviderConfig",
  "scim role list": "/scim/v3/Roles",
  "scim user list": "/scim/v3/users",
  "scim user show": "/scim/v3/users/{userID}",
  "event list": "/v3/Events/FromStartDate",
  "event search": "/v3/Events/search",
  "audit activity list": "/v3/ActivityAudits",
  "audit activity show": "/v3/ActivityAudits/{id}",
  "audit activity details": "/v3/ActivityAudits/Details",
  "audit auth-request list": "/v3/AuthorizationRequestAudits",
  "audit auth-request show": "/v3/AuthorizationRequestAudits/{id}",
  "admin-request list": "/v3/AdminAccessRequest",
  "admin-request show": "/v3/AdminAccessRequest/{requestId}",
  "auth-request list": "/v3/AuthorizationRequest",
  "auth-request show": "/v3/AuthorizationRequest/{systemId}",
}).map(([command, path]) => [command, resourceReadDefinition(command, path)]));
const build = (hosted: boolean) => ({
  ...Object.fromEntries(Object.entries(deletes).map(([name, routes]) => [name, {
    description: `Preview ${name}; ${routes.map(({ method, path }) => `${method} ${path}`).join(" or ")}; delete operation ${name.replaceAll(" ", ".")}, refused when the profile turns writes or deletes off. Re-reads targets, binds state into confirmation, requires --execute, --confirm and --confirm-delete, persists redacted intent and sends once without retries.${name === "computer deactivate" ? " Archives and deletes computers." : name === "policy discard-draft" ? " Irreversibly discards draft changes." : name === "policy app remove" ? " Removes applications only; never mixed with additions." : ""}`,
    flags: { ...flags, execute: "Send once after re-read and both exact confirmations", confirm: "Exact confirmation from preview", "confirm-delete": "Exact deleteConfirmation from preview: DELETE <operation> <count> <targets>",
      ...(name.startsWith("computer ") ? computerWriteFilters : {}),
      ...(name === "policy delete" ? { force: "Force deletion. A writes.operations list must also contain policy.delete.force (default: false)" } : {}),
      ...(name === "policy app remove" ? { os: "Required windows|macos", "app-group": `Required application group UUID; ${hosted ? `1-${HOSTED_TARGETS}` : "one or more"} application UUIDs follow as positional arguments` } : {}),
    },
    examples: [`beyondtrust-axi ${name} <uuid>${name === "policy app remove" ? " --os windows --app-group <uuid> <application-uuid>" : ""}`, `beyondtrust-axi ${name} --help`],
  }])),
  ...Object.fromEntries(Object.entries(jitWrites).map(([name, route]) => [name, {
    description: `Preview ${name}; POST ${route.path}; write operation ${name.replaceAll(" ", ".")}; validates input and re-reads before exact confirmation, durable redacted intent and one send without retries.${name === "admin-request create" ? " A pre-approved request grants admin rights." : name === "app-switcher connect" ? " No connector read endpoint exists in the export; checks API access and previews the registration request." : ""}`,
    flags: { ...flags, execute: "Send once after re-read and exact confirmation", confirm: "Exact confirmation from preview; state and file digest must still match",
      ...(route.file ? { file: `Required secure UTF-8 JSON matching ${route.schema} in inventory/swagger.json; maximum 10 MiB; sha256 bound into confirmation${name === "auth-request notify" ? "; all ten fields required" : ""}` } : { decision: name === "admin-request create" ? "Optional approve; grants admin rights" : "Required approve|deny; approve grants admin rights", by: "Decision maker; required with --decision", ...(name === "admin-request create" ? { computer: "Required computer UUID", user: "Required endpoint user ID" } : { duration: "Session duration in seconds", message: "Decision message" }) }),
    },
    examples: [`beyondtrust-axi ${name}${route.file ? " --file <input.json>" : name === "admin-request create" ? " --computer <uuid> --user <user>" : " <request-uuid> --decision approve --by <user>"}`, `beyondtrust-axi ${name} --help`],
  }])),
  ...Object.fromEntries(Object.entries(identityWrites).map(([name, route]) => [name, {
    description: `Preview ${name}; ${route.method} ${route.path}; write operation ${route.operation ?? name.replaceAll(" ", ".")}; validates input and re-reads before exact confirmation, durable redacted intent and one send without retries.${name === "user resend-invite" ? " Sends an invitation email." : name === "scim user create" ? " Inactive creation is identified in the preview when active is false." : name.startsWith("scim") ? " Deactivation is identified in the preview." : ""}`,
    flags: { ...flags, execute: "Send once after re-read and exact confirmation", confirm: "Exact confirmation from preview; state and file digest must still match", ...(route.schema ? { file: `Required secure UTF-8 JSON matching ${route.schema} in inventory/swagger.json; maximum 10 MiB; sha256 bound into confirmation` } : {}) },
    examples: [`beyondtrust-axi ${name}${name.endsWith(" create") ? "" : " <uuid>"}${name.startsWith("domain ") ? " <domain>" : route.schema ? " --file <input.json>" : ""}`, `beyondtrust-axi ${name} --help`],
  }])),
  ...Object.fromEntries(Object.entries(policyWrites).map(([name, routes]) => [name, {
    description: `Preview ${name}; ${routes.map(({ method, path }) => `${method} ${path}`).join(" or ")}; write operation named by replacing command spaces with dots; re-reads targets and sends once after exact confirmation and durable private intent. File inputs are secure, at most 10 MiB, with sha256 bound into confirmation. Policy files are sent byte-identically; application additions require UTF-8 JSON.`,
    flags: { ...flags, execute: "Send once after re-read and exact confirmation", confirm: "Exact confirmation from preview; re-read and file digest must still match",
      ...(["policy create", "policy update"].includes(name) ? { name: "Policy name (required for create)", description: "Policy description" } : {}),
      ...(["policy create", "policy upload", "policy app add"].includes(name) ? { file: name === "policy app add" ? "Required JSON array of additions using the committed OS application payload schema; no delete or request envelope; supported types: Windows bat|com|cpl|exe|msc|msi|ps1|reg|rpsc|rpss|unex|wsh, macOS bin|bund|pkg|scr|sudo|pref; maximum 10 MiB" : "Required policy XML file; maximum 10 MiB" } : {}),
      ...(name === "policy upload" ? { "auto-assign": "Assign the new revision to the policy's groups (default: false)" } : {}),
      ...(name === "policy auto-assign" ? { revision: "Required revision UUID belonging to this policy" } : {}),
      ...(name === "policy app add" ? { os: "Required windows|macos", "app-group": "Required application group UUID in the policy" } : {}),
    },
    examples: [`beyondtrust-axi ${name} --help`, `beyondtrust-axi ${name}${name === "policy create" ? " --name example --file <policy-file>" : name === "policy app add" ? " <policy-uuid> --os windows --app-group <uuid> --file <apps-file>" : ` <policy-uuid>${name === "policy update" ? " --name example" : name === "policy upload" ? " --file <policy-file>" : " --revision <uuid>"}`}`],
  }])),
  home: { description: "Show a read-only live computer, group and policy summary (3 rows each, 8 seconds, 5 requests, 256 KiB); denied and incomplete reads are explicit", flags: { ...flags, offline: "Local profile context only; no secrets or API calls (default: false)" }, examples: ["beyondtrust-axi", "beyondtrust-axi home --offline", "beyondtrust-axi home --profile <name>"] },
  "setup hooks": { description: "Explicitly install or repair offline session context for Claude Code, Codex and OpenCode; preserves unrelated settings", flags: { agent: "claude|codex|opencode|all (default: all)", directory: "Agent configuration home (default: user home; respects agent config environment overrides)", help: "Show command help" }, examples: ["beyondtrust-axi setup hooks", "beyondtrust-axi setup hooks --agent codex", "beyondtrust-axi setup hooks --directory <home>"] },
  "auth status": { description: "Validate local credential readiness without API calls", flags, examples: ["beyondtrust-axi auth status", "beyondtrust-axi auth status --profile <name>"] },
  "profile list": { description: "List named file profiles without resolving secrets", flags, examples: ["beyondtrust-axi profile list", "beyondtrust-axi profile list --config <path>"] },
  "config path": { description: "Show effective configuration and state paths", flags, examples: ["beyondtrust-axi config path", "beyondtrust-axi config path --config <path>"] },
  doctor: { description: "Verify credentials and API access with a bounded About read", flags, examples: ["beyondtrust-axi doctor", "beyondtrust-axi doctor --profile <name>"] },
  about: { description: "Read API versions (GET /v3/About)", flags, examples: ["beyondtrust-axi about", "beyondtrust-axi about --profile <name>"] },
  "task status": { description: "Read task detail (GET /v3/Tasks/{id}); a write result is not assumed to be a task ID", flags: { ...flags, id: "Required task UUID" }, examples: ["beyondtrust-axi task status --id <uuid>", "beyondtrust-axi task status --id <uuid> --fields task"] },
  ...Object.fromEntries(Object.entries(computerWrites).map(([name, paths]) => [name, {
    description: `Preview ${name}; ${name === "computer authorise" ? `provide ${hosted ? `1-${HOSTED_TARGETS} ` : ""}explicit computer UUIDs or a non-empty computer-list filter selection; filter preview counts matches and shows the first 20 hosts with no maximum count; filter execution requires exact count-bearing confirmation` : `positional computer UUIDs required${name.endsWith(" request") ? " (exactly 1)" : hosted ? ` (maximum ${HOSTED_TARGETS})` : ""}`}; POST ${paths.join(" or ")}; write operation ${name.replaceAll(" ", ".")}; sends once without retries`,
    flags: { ...flags, execute: "Send after re-read, exact confirmation and durable private intent", confirm: "Exact confirmation from preview; re-read must still match", ...(name === "computer authorise" ? { group: "Optional target group UUID", ...computerWriteFilters } : {}) },
    examples: [`beyondtrust-axi ${name} <uuid>`, `beyondtrust-axi ${name} <uuid> --execute --confirm '<exact confirmation>'`, ...(name === "computer authorise" ? ["beyondtrust-axi computer authorise --host example"] : [])],
  }])),
  ...Object.fromEntries(Object.entries(downloads).map(([name, path]) => [name, {
    description: `Download raw bytes (GET ${path}); a read that is refused only when downloads.allow is false; new 0600 file only, maximum 50 MiB`,
    flags: { ...flags, out: "Required new destination file; never overwritten" },
    examples: [`beyondtrust-axi ${name}${path.includes("{") ? " <uuid>" : ""} --out <file>`, `beyondtrust-axi ${name} --help`],
  }])),
  ...Object.fromEntries(Object.entries(groupWrites).map(([name, routes]) => [name, {
    description: `Preview ${name}; ${routes.map(({ method, path }) => `${method} ${path}`).join(" or ")}; write operation ${name.replaceAll(" ", ".")}; re-reads targets and sends once without retries.${hosted ? ` Group IDs and explicit computer selections are limited to ${HOSTED_TARGETS}.` : ""} Computer filters count matches and preview the first 20 hosts without a maximum count. CSV imports require a secure UTF-8 file up to 10 MiB and bind its sha256 into confirmation.`,
    flags: { ...flags, execute: "Send after re-read, exact confirmation and durable private intent", confirm: "Exact confirmation from preview; re-read must still match",
      ...(["group create", "group update"].includes(name) ? { name: "Group name (required for create)", description: "Group description" } : {}),
      ...(name === "group create" ? { default: "Create as the default group (default: false)" } : {}),
      ...(name === "group assign-policy" ? { revision: "Required policy revision UUID" } : {}),
      ...(name === "group import-computers" ? { file: "Required CSV input file, maximum 10 MiB" } : {}),
      ...(["group add-computers", "group remove-computers"].includes(name) ? computerWriteFilters : {}),
    },
    examples: [`beyondtrust-axi ${name} --help`, `beyondtrust-axi ${name}${name === "group create" ? " --name example" : name === "group add-computers" ? " <group-uuid> <computer-uuid>" : name === "group remove-computers" ? " <computer-uuid>" : ` <group-uuid>${name === "group assign-policy" ? " --revision <uuid>" : name === "group import-computers" ? " --file <csv>" : name === "group update" ? " --name example" : ""}`}`],
  }])),
  ...Object.fromEntries(Object.entries(resourceReads).map(([name, entry]) => [name, { description: entry.description, flags: { ...flags, ...entry.flags }, ...(entry.fields ? { fields: entry.fields } : {}), ...(entry.fullFields ? { fullFields: entry.fullFields } : {}), examples: entry.examples }])),
});
export const catalogue = build(false);
/** The same commands, naming the target limit a hosted run keeps. */
export const hostedCatalogue = build(true);
export type CommandEffect = "read" | "write" | "local";
const localCommands = new Set(["setup hooks", "auth status", "profile list", "config path"]);
const readCommands = new Set([...Object.keys(resourceReads), ...Object.keys(downloads), "home", "doctor", "about", "task status"]);
/** Every command outside the known read and local sets is a write, so a new command is never labelled a read by default. */
export function commandEffect(command: string): CommandEffect { return localCommands.has(command) ? "local" : readCommands.has(command) ? "read" : "write"; }
export function help(commands = catalogue) { return { description: DESCRIPTION, commands: Object.entries(commands).map(([command, entry]) => ({ command, effect: commandEffect(command), description: entry.description })), help: ["Run beyondtrust-axi <command> --help for flags and examples"] }; }
