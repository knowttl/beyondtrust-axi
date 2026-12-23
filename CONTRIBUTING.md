# Contributing

Use strict ESM TypeScript, Node.js 24 or later for development and pnpm through Corepack.
Keep changes focused.
Read [AGENTS.md](AGENTS.md) and [the design](docs/design.md) for boundaries.

## Checks

```sh
corepack pnpm run setup
corepack pnpm run build
corepack pnpm run lint
corepack pnpm test
corepack pnpm run spec:check
corepack pnpm run docs:check
corepack pnpm run identifiers:check
```

The test:selective script runs the full suite: lint, test, spec:check, docs:check and identifiers:check.
The suite is short, so there is no test selection or hand-kept test map.
The full B1 suite runs under scripts/isolated.ts with isolated HOME, XDG and agent configuration.
It always exercises the packaged CLI and profile, network and identifier safety baselines.
Follow the bstack verification skill test quality rules when writing or reviewing tests.
Use synthetic tenant example and never a live tenant.
The export is committed byte-for-byte from the approved sanitized artifact, with both hashes and the one organization-label substitution in inventory/specs.json.
Do not fetch the specification during tests.
After catalogue changes, build and run docs:generate followed by docs:check.
Keep process notes out of git and never hand-edit generated docs or changelogs.

## Delivery and releases

Use conventional commits and describe the problem, consequence, fix, scope and checks in the PR.
The maintainer's merge gate runs test:selective and an independent pull-request review before merge.
Release-please is the only workflow, and publication requires the owner's npm reservation and trusted publisher setup.
Publication only builds and packs a tarball, relying on the merge gate for checks, then publishes with npm OIDC provenance and no publishing token.
