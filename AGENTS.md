# Contributing agents

Use Node.js 24 or later and pnpm through Corepack; checks and the full suite are listed in [CONTRIBUTING.md](CONTRIBUTING.md).
Run build, lint, test, spec:check, docs:check and identifiers:check before review.
For testing, verification and test quality rules use the bstack verification skill; for routing use the bstack-mode skill.
Tests stay offline with the network-deny guard and synthetic tenant example; scripts/isolated.ts isolates user configuration.
Never contact a real tenant; commissioning follows the complete build through artium-axi.
Boundaries and write gates are in [docs/design.md](docs/design.md) and the [README safety section](README.md#safety).
src/catalogue.ts owns the command catalogue; generate docs/commands.md and skills/beyondtrust-axi/SKILL.md through scripts/generate-docs.ts.
src/profiles.ts owns profile selection and SecretRefs; src/private-file.ts owns file security.
inventory/specs.json records export hashes and the organization-label substitution; inventory/capabilities.json accounts for 94 operations and planned coverage never enables execution.
Only lowercase DNS hosts ending .beyondtrustcloud.com over verified HTTPS without redirects; never change hosts automatically.
Never expose secret-derived strings in argv, output, errors or journals.
Writes need every gate in docs/design.md and one send after durable redacted intent; deletes also need writes.allowDeletes and exact --confirm-delete.
Never replay ambiguous writes or mix application additions and removals.
Later API fixtures cite method and path from the committed export.
Keep secrets, customer identifiers, internal hosts and process notes outside git.
Never hand-edit generated artifacts or CHANGELOG.md; the repository declares no hosted test CI and release-please is the only workflow.
