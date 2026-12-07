# Testing

Tests stay offline behind the network-deny guard and use the synthetic tenant example.
The required command is `corepack pnpm test`, which runs tsc, vitest run and the generated-document check through scripts/isolated.ts.
Write and review tests against the canonical test-quality rules in the bstack verification skill.
AGENTS.md is kept to pointers by test/agents-rules.test.ts, and test/discovery.test.ts keeps every test file discoverable.
