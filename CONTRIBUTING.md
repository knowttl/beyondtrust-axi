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
A release is published only after `corepack pnpm run test:selective` passes on the release tag in the same workflow run.
Its `verify` job checks out the tag with read-only repository access and runs the full suite, and the `publish` job needs it to succeed.
Publication then builds and packs a tarball from the same tag and publishes it with npm OIDC provenance and no publishing token.
Pull requests and ordinary pushes run no hosted checks.
If `verify` fails, nothing is published, and the release tag and GitHub release stay without an npm package.
For a runner or network fault, re-run the failed jobs of that workflow run, which repeats `verify` and then `publish`.
For a real defect, fix it on `main` and merge the next release-please pull request, which verifies and publishes the next version.
