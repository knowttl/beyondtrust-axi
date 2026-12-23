# beyondtrust-axi

Inspect BeyondTrust PM Cloud Endpoint Privilege Management through compact, guarded AXI commands.

[![npm](https://img.shields.io/npm/v/@knowttl/beyondtrust-axi)](https://www.npmjs.com/package/@knowttl/beyondtrust-axi) [![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE) [![Node](https://img.shields.io/badge/node-%3E%3D22.12-blue)](package.json) [![Provenance](https://img.shields.io/badge/npm-provenance-blue)](https://www.npmjs.com/package/@knowttl/beyondtrust-axi#provenance) [![AXI](https://img.shields.io/badge/AXI-agent%20experience-blue)](https://github.com/knowttl)

[Why](#why-this-exists) | [Quickstart](#quickstart) | [Agents](#use-with-your-agent) | [Coverage](#what-it-covers) | [Safety](#safety) | [Configuration](#configuration) | [Output](#output-and-exit-codes) | [Troubleshooting](#troubleshooting) | [Contributing](#contributing) | [Security](#security) | [License](#license)

## Why this exists

Agents need compact, predictable access to BeyondTrust PM Cloud Endpoint Privilege Management without guessing routes or replaying disruptive requests.
This project pins the vendor OpenAPI contract and builds bounded reads, explicit write gates and redacted output in separate slices.
B2 supplies local discovery, credential readiness, API diagnostics, versions and task status.
B3 adds 12 computer, group and policy reads, including Windows and macOS application groups.
B4 adds 18 user, role, domain, account, authentication-provider and SCIM reads.
B5 adds 11 event, audit and JIT request reads.
B6 adds four raw-byte downloads for computer logs, policies, policy revisions and the API definition.
B7 adds the write coordinator and computer authorise, reject, archive, unarchive, logs request and details request commands, covering eight POST operations.
B8 adds group create, update, set-default, assign-policy, clear-policy, add-computers, import-computers and remove-computers through the coordinator, covering ten operations.
B9 adds policy create, update, upload, auto-assign and Windows/macOS app add through the coordinator, covering six operations.
B10 adds twelve user, accepted-domain and SCIM write operations through the coordinator.
B11 adds admin-request create/decide, auth-request notify and app-switcher connect through the coordinator, covering four operations.
B12 completes six delete operations and Windows/macOS application removal with separate delete permission and confirmation, and prepares the initial 0.1.0 release.
The [94-operation ledger](inventory/capabilities.json) describes planned coverage and never enables execution.

## Quickstart

Requires Node.js 22.12 or later and Corepack.
Run the published package:

```sh
npx -y @knowttl/beyondtrust-axi
npx -y @knowttl/beyondtrust-axi config path
```

To run from a checkout:

```sh
corepack pnpm run setup
corepack pnpm run build
node bin/beyondtrust-axi.js
node bin/beyondtrust-axi.js config path
```

A fresh home prints status: not configured and count: 0 without network access.
Configured home reads computers, groups and policies using existing API permissions, showing at most three rows per resource with returned counts and service totals when available.
It shares an eight-second, five-request and 256 KiB budget, makes no management writes and does not retry rate limits.
Partial samples include a command to read more; failed or denied resources carry errors instead of zero counts and return exit code 1 while preserving successful reads.
Use `beyondtrust-axi home --offline` for local profile context without secrets or API calls.
For local readiness, supply BEYONDTRUST_AXI_CLIENT_SECRET through a secret manager or private environment, then run:

```sh
export BEYONDTRUST_AXI_HOST=example-services.pm.beyondtrustcloud.com
export BEYONDTRUST_AXI_CLIENT_ID=synthetic-client
node bin/beyondtrust-axi.js auth status
```

Replace the synthetic host and client ID with your API account metadata.
See the [configuration guide](docs/configuration.md) for the PM Cloud API host format.
auth status validates local credentials and makes no token exchange or API request.

## Use with your agent

beyondtrust-axi-hook is the session entry point and emits the local home view without resolving secrets or contacting the API.
Opt in explicitly after installing the CLI in a stable location:

```sh
npm install -g @knowttl/beyondtrust-axi
beyondtrust-axi setup hooks
beyondtrust-axi setup hooks --agent codex
```

Setup installs or repairs Claude Code SessionStart settings, Codex SessionStart hooks, and an OpenCode system-context plugin.
It preserves unrelated settings, reports failures with exit code 1, and reports unchanged integrations on repeat setup.
Setup never creates or edits Codex's TOML configuration file.
Codex 0.124 and later run hooks by default, so set `hooks = true` in its `[features]` table yourself only if you turned hooks off.
On Codex 0.124.0 to 0.128.0 the setting is named `codex_hooks`.
Restart your agent after setup; Codex may require its own hook trust approval.
The hook always reports offline local readiness, never live API verification, and has a three-second host timeout.
Setup uses a PATH-verified hook executable when it resolves to this installation, otherwise an absolute Node and script path; repeat setup after relocating the installation.
Defaults are ~/.claude/settings.json, ~/.codex/hooks.json, and ~/.config/opencode/plugins/beyondtrust-axi.js.
CLAUDE_CONFIG_DIR, CODEX_HOME, OPENCODE_CONFIG_DIR and XDG_CONFIG_HOME override the corresponding defaults; `--directory <home>` instead targets agent directories under that explicit home.
Remove the beyondtrust-axi-hook SessionStart handler or managed OpenCode plugin to uninstall; leave unrelated settings in place.
The generated [skill](skills/beyondtrust-axi/SKILL.md) provides on-demand discovery and grants no credentials or permissions.
Use the hook, the skill or both; neither is required for normal CLI use.
Skill commands use npx as shown in [Quickstart](#quickstart).
Install the skill separately with `npx -y skills add knowttl/beyondtrust-axi --skill beyondtrust-axi`.
Live commissioning remains pending: link the real-tenant verification for [issue #28](https://github.com/knowttl/beyondtrust-axi/issues/28) before claiming readiness.
Offline fixtures and hook checks do not prove live tenant compatibility.

## What it covers

| Group | Purpose | Access | Reference |
|---|---|---|---|
| home | Bounded live summary; --offline for local profile context | API read or explicit local read | [Commands](docs/commands.md) |
| setup hooks | Opt-in session integration install and repair | Local configuration write | [Commands](docs/commands.md) |
| auth | Local credential readiness | Local read | [Configuration](docs/configuration.md) |
| profile | Named profile list | Local read | [Configuration](docs/configuration.md) |
| config | Effective config and state paths | Local read | [Configuration](docs/configuration.md) |
| doctor | Authenticate and verify About access | API read | [Commands](docs/commands.md) |
| about | Console, reporting database and policy editor versions | API read | [Commands](docs/commands.md) |
| task status | Task detail by --id UUID | API read | [Commands](docs/commands.md) |
| computer | List, detail, command logs and agent log metadata | API read | [Commands](docs/commands.md) |
| computer authorise, reject, archive, unarchive, logs request, details request | Preview or send a computer action once | Gated write | [Commands](docs/commands.md) |
| group | List and detail | API read | [Commands](docs/commands.md) |
| group create, update, set-default, assign-policy, clear-policy, add-computers, import-computers, remove-computers | Preview or send a group change once | Gated write | [Commands](docs/commands.md) |
| policy | List, detail, revisions, assigned groups and platform application groups | API read | [Commands](docs/commands.md) |
| policy create, update, upload, auto-assign, app add | Preview or send a policy change once | Gated write | [Commands](docs/commands.md) |
| user, role, global-role, domain | List and show identity and access metadata | API read | [Commands](docs/commands.md) |
| user create, update, preferences set, assign-roles, disable, enable, resend-invite; domain create, update; scim user create, replace, patch | Preview or send an identity change once | Gated write | [Commands](docs/commands.md) |
| api-account, auth-provider | List API accounts and show authentication provider configuration | API read | [Commands](docs/commands.md) |
| scim | Resource types, schemas, service configuration, users and roles | API read | [Commands](docs/commands.md) |
| event | Compact ECS events from a start date or filtered window | API read | [Commands](docs/commands.md) |
| audit activity, audit auth-request | Vendor activity and authorization request audits | API read | [Commands](docs/commands.md) |
| admin-request, auth-request | List and show JIT requests | API read | [Commands](docs/commands.md) |
| admin-request create, decide; auth-request notify | Preview or send an admin request, decision or ITSM ticket callback once | Gated write | [Commands](docs/commands.md) |
| app-switcher connect | Preview or register Insight connectors once | Gated write | [Commands](docs/commands.md) |
| computer delete, deactivate; group delete; domain delete; policy delete, discard-draft, app remove | Preview or send a deletion once | Gated delete | [Commands](docs/commands.md) |
| computer log download, policy download, policy revision download, api-definition download | Save raw bytes to a new private file | Gated download | [Downloads](docs/downloads.md) |

Run `beyondtrust-axi <command> --help` for flags and examples.
The [design](docs/design.md) records planned API behavior and B1-B13 slices.
Local commands never contact BeyondTrust; doctor, about, task status and the resource commands explicitly make API requests.
Offline tests do not establish live compatibility.
Token lifetime and the documented rate limit remain unverified until commissioning through artium-axi.

```sh
node bin/beyondtrust-axi.js doctor
node bin/beyondtrust-axi.js about
node bin/beyondtrust-axi.js task status --id <uuid>
```

Only use an actual task ID with task status; undocumented write result UUIDs are not assumed to be task IDs.
About reads accept either a version object or the export's array shape; about returns versions as an array in either case.

Resource lists default to 50 rows; use --limit 1-1000 or --all for up to 1000 rows.
Paged API requests use at most 200 rows per page, with computers sorted by created date ascending to reduce duplicates.
Filters map to the committed API parameters; run each command with --help for the available filter flags.
Array filter values are comma-separated; date filters require matching dates and selection mode.
For commands supporting --sort property:asc or property:desc, see the [command reference](docs/commands.md) for each default.
SCIM user and role lists accept literal --filter expressions and translate bounded reads to startIndex/count pagination.
SCIM list responses accept itemsPerPage greater than the returned Resources count, including partial final pages; user and role lists also require it not to exceed the requested count.
SCIM user and role list continuation advances by returned rows and uses totalResults to determine whether more remain.
Use scim resource-types user or scim resource-types role for resource-type detail; omit the type for the list.
Use scim role list, scim user list and scim user show for SCIM roles and users.
For server-supplied credential handling, see [Safety](#safety).
Event search windows default to the last 24 hours and accept at most 31 days, using full UTC --since and --until timestamps.
Event search requires --os as documented by the export, and supports group, action, code, type, application, host, domain, user, user-domain and policy filters.
Event search --action is not reliable on live tenants: valid actions can return no rows, so verify results.
The live search route returns a paged envelope with pageNumber, pageSize, pageCount, totalRecordCount and events instead of the documented totalRecordsReturned model, so event search accepts only that envelope and rejects the documented shape.
Search results are newest first by @timestamp, and --since and --until filter on ingestion time rather than @timestamp.
Events default to time, host, user, action, code, application and rule columns; --full returns complete redacted ECS objects.
Event list total is null because totalRecordsReturned counts only the returned page.
Event search total is totalRecordCount, which the API caps at 10000, so a total of 10000 is a lower bound; a cursor is offered while pageCount has further pages.
Event list fetches at most the first 1000 records ingested after --since with RecordSize and applies row limits and cursor offsets locally; the endpoint has no server pagination or end-time parameter.
Event list requires a full UTC --since timestamp within the last 31 days, defaulting to 24 hours ago; use event search for historical windows, explicit end times and server pagination.
Event list --since is an ingestion time, so rows can have earlier event times; the returned set is sorted newest first by event time.
Audit show IDs are decimal int64 identifiers; admin-request show takes a UUID and auth-request show takes an opaque system identifier via --id.
Audit activity show returns a single detail object, unlike the export's paged envelope.
Audit auth-request show returns a documented paged envelope without request paging parameters, so its returned rows are bounded locally.
Every list returns data, count, total and cursor, including audit auth-request show and auth-request show; object detail reads return data.
When cursor is non-null, repeat the command with --cursor <cursor>, retaining the same configuration, profile, account, resource ID, filters and sort.
Cursors encode positions, a context digest and, for events, frozen window timestamps; they contain no credentials and are not authorization tokens or a server snapshot.
Unpaged lists, including roles, domains, API accounts and SCIM discovery, apply row limits client-side and fetch the response again when resumed, so changes to the source may move rows.
The shared request, time or byte budget can return a partial list with a cursor after at least one completed page; other failures remain errors.
The export omits success schemas for group detail, policy detail and computer command logs; these commands validate the JSON container and preserve its fields.
Response validation accepts null errorInfo fields and optional object references even when the export omits nullable.
Read responses accept unknown string enum members; filters, request bodies and every write path retain strict enum validation.
Auth-request list accepts both the export's array and a paged envelope containing pageNumber, pageSize, totalRecordCount, pageCount and data; envelopes retain totals and support page cursors.
Paged reads accept non-negative integer pageNumber and pageSize values without requiring them to echo the request; continuation uses the requested position and returned pageCount.
For modeled responses, schemas marked additionalProperties:false reject unexpected fields with API_RESPONSE_INVALID, including differently cased property names.
The export's Policy Editor application-group examples use PascalCase keys that conflict with its camelCase schemas; responses matching those examples are rejected.

## Safety

Secrets use env/file SecretRefs, never inline config or argv; output redacts secret-derived strings before truncation.
The profile's client secret, the token request and access tokens are never shown, whatever the profile says.
Secret values the API returns, such as SCIM passwords, URL passwords and the documented audit integration credential fields, are hidden by default.
Hidden values are replaced by `***redacted***` wherever repeated in the validated response, before row selection, event projection and truncation, and the output's help says once that they are hidden.
Set `showSecrets: true` in a file profile, or `BEYONDTRUST_AXI_SHOW_SECRETS=true` for an environment profile, to show them as the API returns them.
This setting is never a command line flag.
No command fetches a new or existing secret as its result, and SCIM passwords supplied in write files stay redacted from previews, results and journals.
Hosts must be lowercase DNS names ending .beyondtrustcloud.com, without scheme, port, path, userinfo or IP; origins are HTTPS only.
TLS certificate verification is always enabled and redirects are refused.
Tokens stay in memory for one command, using OAuth2 client credentials with form-encoded `grant_type=client_credentials`, `client_id`, `client_secret` and the fixed Management API `scope=urn:management:api`.
Resource reads share a budget of 10 requests including authentication and 60 seconds; JSON responses share an 8 MiB cap.
For home's smaller startup budget, see [Quickstart](#quickstart).
Downloads read from the API and write one new private --out file, so they follow reading and `downloads.allow: false` is the only setting that refuses them.
Successful downloads stream raw bytes without parsing or printing the body, with a separate 50 MiB content cap and the same request and time budgets.
The destination is created exclusively with mode 0600 on POSIX; existing files and symlinks are refused.
For failure cleanup, Windows file protections and platform verification limits, see [Downloads](docs/downloads.md).
Success reports path, size in bytes, sha256 and contentType.
The three resource downloads take a positional UUID; api-definition download needs only --out.
One token re-exchange is permitted on read 401 or within 30 seconds of expiry.
Resource read 429 retries at most twice, honoring valid Retry-After delays up to 10 seconds and refusing longer or malformed values; a missing header uses one second.
Token exchanges are not retried.
Non-success HTTP responses use status and headers for stable error codes.
HTTP 400 responses, token endpoint 401 responses and 401 or 403 responses to writes read JSON error bodies up to a separate 1 MiB per-response cap and two seconds; unreadable, invalid or oversized bodies retain status-based errors.
For resource error messages and recovery guidance, see [Troubleshooting](#troubleshooting).
Other non-success responses are handled from status and headers without waiting for or parsing their bodies.
beyondtrust-axi acts for the API account it is given, so the account's own roles in the tenant decide what a read or write may do.
With no setting, file profiles and environment profiles allow reads, downloads and writes, and every write still needs its preview and exact confirmation.
BEYONDTRUST_AXI_READ_ONLY=1 or true refuses every write and always wins, and invalid values fail closed.
The profile's `writes` object only restricts: `allowWrites: false` refuses writes, an `operations` list allows only the listed operations, for example `computer.authorise`, and an empty list allows none.
`allowWrites: true` without a list allows every write.
Deletes are writes, and `writes.allowDeletes: false` refuses them.
A profile with an `operations` list keeps its earlier meaning that deletes also need `writes.allowDeletes: true`.
When Artium hosts the tool, absent settings keep writes, deletes and downloads off, and Artium passes the settings it allows explicitly.
The vendor's answer decides the rest: an HTTP 401 or 403 to a write is reported as a failure with the API's reason, and nothing was changed.
Computer writes validate locally, re-read the targets and preview by default; preview makes no mutation and creates no journal.
Repeat the command with --execute and the exact --confirm phrase to persist a private durable intent and send once.
Authorise accepts the same filter flags as computer list instead of IDs, for example --host example or --group-id <uuid>; --group <uuid> selects the destination group.
Filter previews count matching computers and show the first 20 hosts, with no maximum count.
Confirmation binds the count, filter fields and destination group; the server re-applies filters when executing, so membership can change after the count.
Unfiltered all-computer selections are refused; reject, archive and unarchive accept only IDs, and logs/details request require exactly one ID.
Explicit selections accept any number of distinct UUIDs, because the PM Cloud API sets no maximum on its `computerIds`, `groupIds` or application delete arrays in `inventory/swagger.json`.
Write preparation allows six requests plus one per explicit target, and at least 26, for target re-reads, an optional group re-read, authentication and bounded read recovery, within the same 60 seconds and 8 MiB.
Group writes use the same preview, confirmation and durable intent gates, and an operations list must name the group operation.
Group update previews the diff and preserves fields not supplied.
Clear-policy names any assigned policy that endpoints lose and also accepts groups with no assigned policy.
Add-computers and remove-computers also accept computer-list filters with counted, unbounded selections.
Remove-computers changes only group membership; the computers remain and this operation does not require delete permission.
Import-computers accepts a non-empty UTF-8 CSV file without NUL bytes up to 10 MiB, binds its SHA-256 into confirmation and sends its captured bytes as multipart csvFile; see the [file protection requirements](docs/configuration.md).
Group confirmations bind the intended change and re-read state of existing target groups, so a changed target group or input file requires a new preview.
Create reads the group collection filtered by the requested name because it has no existing target group.
Policy writes use the same gates with exact operation names derived by replacing command spaces with dots.
Policy and application-addition files follow the [file protection requirements](docs/configuration.md).
Create and upload capture a secure non-empty policy file up to 10 MiB and bind its SHA-256 into confirmation; the journal records size and digest, and the multipart request sends the captured bytes unchanged under PolicyFile with a fixed filename, including UTF-16 XML.
Policy update preserves omitted name or description fields and previews the diff.
Auto-assign requires a revision belonging to the policy and binds its revision and assigned-group re-reads into confirmation; upload --auto-assign also previews assigned groups.
App add requires --os windows|macos, --app-group and --file containing a non-empty UTF-8 JSON array of application payloads using the committed export's lowercase field names, for example `[{"type":"exe","description":"example","fileName":{"matchType":"Exact","value":"<executable-name>"}}]` for Windows.
Application types and matcher schemas are validated locally; unsupported Windows matchers and any unknown fields or delete payloads are refused.
The app request wraps these additions in the documented applicationData envelope for the selected group, and binds the file digest, policy and application-group re-reads into confirmation.
App-add previews show only the policy identity and available revision/draft metadata, the target application group's ID and name, the additions request and file size/digest, not the full policy or application-group re-reads.
No mutation is retried or reauthenticated, including 401 or 429 responses.
Identity writes use the same gates and positional target UUIDs; creation reads the corresponding collection before preview or send.
User and SCIM payloads come from secure UTF-8 JSON files up to 10 MiB and must match the committed request schemas, including their lowercase property names.
For example, user assign-roles accepts `{"globalRolesIds":["<role-uuid>"]}` and scim user patch accepts `{"operations":[{"op":"replace","path":"active","value":[{"valueBoolean":false}]}]}`.
File digests and re-read state are bound into confirmation; SCIM passwords are redacted from previews, results and durable intent.
User create previews the roles and admin flag; resend-invite warns that it sends email.
User update warns when every supplied field matches the current user; this warning does not skip an explicitly confirmed send.
SCIM create with active false warns that it creates an inactive user; replace and patch requests that set active false retain the deactivation warning.
The operation for user preferences set is `user.preferences`; other identity operation names replace command spaces with dots.
JIT and integration writes use exact operations `admin-request.create`, `admin-request.decide`, `auth-request.notify` and `app-switcher.connect`.
Admin-request create requires --computer and --user, with only optional --decision approve paired with --by; creation-time denial is not supported.
A pre-approved request grants admin rights, and the preview warns about this effect.
Admin-request decide takes a request UUID, --decision approve|deny and --by, with optional --duration in seconds and --message.
Notification files require all ten documented fields; connector files follow AppSwitcherRequest in the committed export.
Both files use the same private file checks, 10 MiB limit and SHA-256 confirmation binding as other JSON writes.
JIT commands re-read the computer or request; App Switcher has no connector read endpoint in the export, so it checks About access and warns that existing connector state cannot be re-read.
Domain create takes a domain argument, and domain update takes a UUID followed by the new domain; both send the documented domainName property.
The journal stores an auditId, operation, time and redacted request in a new private file under the state directory's writes subdirectory.
Journal contents are flushed before sending; POSIX also flushes the directory, and Windows uses the existing handle-bound protected-file writer.
On OUTCOME_UNKNOWN, reconcile remote state using the returned auditId before any further action; never replay an ambiguous write.
Deletes additionally require exact --confirm-delete and are refused by the delete settings above.
See the [command overview](#what-it-covers) for delete commands.
Preview returns confirmation and deleteConfirmation; execution requires both --confirm and --confirm-delete exactly as returned after re-reading current targets.
Policy delete previews assigned groups, and with an operations list --force also needs the policy.delete.force operation in it.
Policy app remove accepts a policy UUID, --os windows|macos, --app-group and one or more application UUIDs, verifies group membership and sends only the documented delete array.
Computer delete and deactivate support explicit UUIDs or computer-list filters with a count-bearing confirmation and no maximum filter count.
Deactivate archives and deletes computers; discard-draft irreversibly loses policy draft changes.
The owner commissions the complete build through artium-axi afterwards.

## Configuration

See the [configuration guide](docs/configuration.md) for profile configuration discovery and the [agent setup instructions](#use-with-your-agent) for agent configuration writes.
Run beyondtrust-axi config path to locate the effective paths.

| Platform | Config | State |
|---|---|---|
| Linux/macOS | ~/.config/beyondtrust-axi/config.json | ~/.local/state/beyondtrust-axi |
| Windows | APPDATA/beyondtrust-axi/config.json | LOCALAPPDATA/beyondtrust-axi |

Config precedence is --config, BEYONDTRUST_AXI_CONFIG, then platform path.
Profile precedence is --profile, BEYONDTRUST_AXI_PROFILE, complete environment profile, config defaultProfile, then sole file profile.
The [configuration guide](docs/configuration.md) lists every environment variable, SecretRef format and file protection requirement.
The [credential schema](axi-credential.schema.json) describes host, clientId, clientSecret, the optional download and write restrictions and showSecrets for integration consumers.

## Output and exit codes

All data, errors and next-step hints use TOON on stdout.
Write previews omit send-only fields such as auditId and result rather than displaying them as null.
Sent write results omit preview-only fields preview, confirmation and deleteConfirmation rather than displaying them as null.
Strings truncate at 500 characters by default except for write previews, confirmations and results, and [download success metadata](docs/downloads.md); --full restores complete strings.
On resource reads, --fields selects row columns (for example --fields id,host) and keeps count, total, cursor and help; --fields all is the default.
Column names are validated against the command's --help fields; commands without documented row columns accept only --fields all.
For events, --help lists compact columns in fields and ECS columns for --full in fullFields.
Other commands use --fields to select top-level output fields.
Bare --version, -v and -V print the package version without loading the command graph.

| Exit | Meaning |
|---|---|
| 0 | Success |
| 1 | Configuration, credential, transport or API error |
| 2 | Invalid command, argument or flag |

## Troubleshooting

| Code | Action |
|---|---|
| PROFILE_REQUIRED | Configure a complete environment profile or named file profile. |
| PROFILE_AMBIGUOUS | Pass --profile or set defaultProfile. |
| CONFIG_INVALID | Check host, unknown fields, SecretRefs and complete env metadata. |
| CONFIG_INSECURE | Apply the private file protections in the configuration guide. |
| AUTH_REQUIRED | Supply the selected secret source; never put it in argv. |
| AUTH_ENDPOINT_NOT_FOUND | Check the configured host against the documented -services form; the tool never changes hosts. |
| AUTH_FAILED | Token endpoint 400/401 with invalid_client: check the profile clientId and clientSecret; the secret may have been regenerated. Resource 401: check the API account's access to the named Management, SCIM or Policy Editor API. |
| API_BAD_REQUEST | For resource requests, check command options and values against the returned API reason, when available. |
| NOT_FOUND | For a recognized resource-ID route, follow the returned resource-list command to find valid IDs; for tasks, check the ID returned by the API. |
| API_FORBIDDEN | The tenant refused the API account. For a write, nothing was changed. Check the returned reason and the account's role. |
| REDIRECT_REFUSED | Verify the configured host; redirects are never followed. |
| RATE_LIMITED | Retry later; automatic read retries are bounded. |
| LIMIT_EXCEEDED | Reduce the selection or run the command again. |
| TRANSPORT_ERROR | Check HTTPS connectivity and the configured host. |
| API_RESPONSE_INVALID, AUTH_RESPONSE_INVALID | Check API compatibility with the committed export using the bounded response diagnostics. |
| DOWNLOADS_DISABLED | The profile sets downloads.allow to false. Remove it or set it to true. Hosted runs use artium-axi download. |
| DOWNLOAD_FILE_ERROR | Check destination permissions and free space; follow [partial-file cleanup guidance](docs/downloads.md) before retrying with a new --out path. |
| WRITES_DISABLED | BEYONDTRUST_AXI_READ_ONLY, writes.allowWrites false or a writes.operations list refused the write. The help names the setting and the exact operation. |
| CONFIRMATION_REQUIRED | Preview again and copy the exact confirmation after checking the targets and count. |
| DELETES_DISABLED | Set writes.allowDeletes to true. A profile with an operations list needs it, and false always refuses deletes. |
| DELETE_CONFIRM_REQUIRED | Preview again and copy deleteConfirmation exactly into --confirm-delete. |
| JOURNAL_ERROR | Repair private state directory permissions or storage; no write was sent. |
| OUTCOME_UNKNOWN | Use auditId to reconcile remote state; do not replay the request. |
| VALIDATION_ERROR | Follow the returned help; unknown row fields include valid fields, the command's valid flags and its exact `beyondtrust-axi <command> --help` invocation, without the full command list. |

Resource 400 errors use the first nonblank message, detail or title from the API, redacted before whitespace normalization and a 300-character cap; without a usable reason, they retain the generic rejection message and command-option guidance.
Recognized resource-ID 404 errors name the requested resource kind and redacted ID.
API and token response validation failures include structured diagnostics beside the stable error message.
SCIM list envelope validation failures identify the relevant itemsPerPage, startIndex, totalResults or Resources field in an issues entry.
See the [response diagnostics contract](docs/response-diagnostics.md) for HTTP metadata, sampled response shapes, issue-level received and expected types, key redaction and truncation limits.
Use this evidence to investigate compatibility; it does not establish the cause of a live mismatch.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for offline checks and release mechanics, and [AGENTS.md](AGENTS.md) for repository boundaries.

## Security

Report vulnerabilities privately using the repository's GitHub security advisory reporting if enabled, or contact the maintainer privately.
Never post credentials or tenant responses in an issue.

## License

[MIT](LICENSE), knowttl and beyondtrust-axi contributors.
