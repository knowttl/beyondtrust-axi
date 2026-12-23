import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { catalogue, commandEffect, DESCRIPTION } from "../dist/src/catalogue.js";

const root = process.env.GENERATE_DOCS_ROOT ? pathToFileURL(`${process.env.GENERATE_DOCS_ROOT}/`) : new URL("../", import.meta.url);
const guidance = `The full command set covers 47 reads (including four downloads), 40 write operations and six delete operations.\nWindows and macOS application removal share two Policy Editor POSTs with additions, with distinct permissions and no mixed requests.\nCertificate renewal is not built because the export documents only 410 Gone.\nLocal discovery commands remain offline.\nLists default to 50 rows; --all caps at 1000 rows within shared request, time and byte budgets.\nResume a non-null cursor with the same profile, command, ID, filters and sort.\nWrites require a named file profile, writes.allowWrites and an exact operation allow-list entry; forced read-only takes precedence.\nPreview first, then repeat with --execute and the exact --confirm; deletes additionally require writes.allowDeletes and exact --confirm-delete.\nPolicy delete --force also requires policy.delete.force.\nComputer filter selections have no maximum count; previews show the count and first 20 hosts, and execution confirmations bind that count.\nThe server re-applies filters at execution, so membership can change after counting.\nNever replay OUTCOME_UNKNOWN; reconcile remote state using auditId.\nDownloads require downloads.allow and a new private destination file.\nNever put secrets in argv or contact a live tenant during automated verification.\nLive compatibility, token lifetime, rate limits, download formats and write-result task semantics remain unverified until commissioning through artium-axi.\nSee the README quickstart for running the published npm package and CONTRIBUTING.md for release mechanics.\n`;
const reference = Object.entries(catalogue).map(([name, entry]) => `## ${name}\n\nEffect: ${commandEffect(name)}.\n\n${entry.description.replace(/\.?$/, ".")}\n\n| Flag | Meaning |\n|---|---|\n${Object.entries(entry.flags).map(([flag, description]) => `| --${flag} | ${description} |`).join("\n")}\n\n\`\`\`sh\n${entry.examples.join("\n")}\n\`\`\`\n`).join("\n");
const responseErrorGuidance = "See the README Troubleshooting section for API_RESPONSE_INVALID diagnostics.\n";
const outputs = {
  "inventory/commands.json": `${JSON.stringify({ commands: Object.keys(catalogue).map((command) => ({ command, effect: commandEffect(command) })) }, null, 2)}\n`,
  "docs/commands.md": `# Commands\n\n${DESCRIPTION}.\n\n${guidance}${responseErrorGuidance}\n${reference}`,
  "skills/beyondtrust-axi/SKILL.md": `---\nname: beyondtrust-axi\ndescription: Inspect and manage BeyondTrust PM Cloud Endpoint Privilege Management computers, groups, policies, applications, users, domains, SCIM, events, audits and JIT requests through bounded reads, downloads and explicitly confirmed writes and deletes.\n---\n\n# BeyondTrust AXI\n\n${DESCRIPTION}.\n\nUse beyondtrust-axi setup hooks from a stable installation to opt in to offline ambient context in Claude Code, Codex and OpenCode, or use this skill for on-demand guidance.\nHome reads a bounded live summary when configured; home --offline and session hooks never resolve secrets or contact the API.\nLive commissioning and issue #28 verification remain pending; local fixtures are not live proof.\n${guidance}${responseErrorGuidance}\n${reference.replaceAll("beyondtrust-axi", "npx -y @knowttl/beyondtrust-axi")}`,
};
if (process.argv.slice(2).some((arg) => arg !== "--check")) throw new Error("Use --check or no arguments");
for (const [path, content] of Object.entries(outputs)) {
  const url = new URL(path, root);
  if (process.argv.includes("--check")) {
    if (readFileSync(url, "utf8") !== content) throw new Error(`Generated documentation is stale: ${path}`);
  } else { mkdirSync(new URL("./", url), { recursive: true }); writeFileSync(url, content); }
}
console.log(process.argv.includes("--check") ? "Verified generated command reference and skill" : "Generated command reference and skill");
