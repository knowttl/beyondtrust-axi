# Contributing agents

Use Node.js 24 or later and pnpm through Corepack.
Checks and the full suite are listed in [CONTRIBUTING.md](CONTRIBUTING.md); run them before review.
Read the canonical test-quality rules in the verification skill.
**Test quality.** See docs/testing.md.
Follow the bstack Non-negotiables in /bstack-mode.
Tests stay offline with the network-deny guard and synthetic tenant example.
Never contact a real tenant; commissioning follows the complete build through artium-axi.
Boundaries and write gates are in [docs/design.md](docs/design.md) and the [README safety section](README.md#safety).
src/catalogue.ts owns the command catalogue, and src/profiles.ts owns profile selection and SecretRefs.
src/private-file.ts owns file security.
Generate docs/commands.md and skills/beyondtrust-axi/SKILL.md through scripts/generate-docs.ts.
inventory/specs.json records the export hashes, and inventory/capabilities.json accounts for 94 operations without enabling execution.
Only lowercase DNS hosts ending .beyondtrustcloud.com over verified HTTPS without redirects are allowed, and hosts never change automatically.
Never expose secret-derived strings in argv, output, errors or journals.
Writes need every gate in docs/design.md and one send after durable redacted intent.
Deletes also need the exact --confirm-delete.
writes.allowDeletes true is needed only with a writes.operations list, and false always refuses deletes.
Never replay ambiguous writes or mix application additions and removals.
Later API fixtures cite method and path from the committed export.
Keep secrets, customer identifiers, internal hosts and process notes outside git.
Never hand-edit generated artifacts or CHANGELOG.md.
Use plain dashes and one full sentence per line in long Markdown files.
