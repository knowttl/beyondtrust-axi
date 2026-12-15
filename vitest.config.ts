import { defaultExclude, defaultInclude, defineConfig } from "vitest/config";
import type { Reporter } from "vitest/node";

const requireCompleteRun: Reporter = {
  onTestRunEnd(modules) {
    for (const module of modules) {
      if (module.project.vitest.getGlobalTestNamePattern()) continue;
      for (const test of module.children.allTests()) {
        const { state } = test.result();
        if (state === "skipped" || state === "pending") {
          console.error(`${state}: ${module.relativeModuleId} > ${test.fullName}`);
          process.exitCode = 1;
        }
      }
    }
  },
};

export default defineConfig({
  test: {
    include: defaultInclude,
    exclude: [...defaultExclude, "dist/**"],
    setupFiles: ["test/support/deny-network.ts"],
    allowOnly: false,
    reporters: ["default", requireCompleteRun],
  },
});
