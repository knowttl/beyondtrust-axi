export type Step = { name: string; args: string[] };

export const steps: Step[] = [
  { name: "build", args: ["node_modules/typescript/bin/tsc", "-p", "tsconfig.json"] },
  { name: "vitest", args: ["node_modules/vitest/vitest.mjs", "run"] },
  { name: "docs-fresh", args: ["scripts/generate-docs.ts", "--check"] },
];
