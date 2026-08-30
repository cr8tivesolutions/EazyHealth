import { defineConfig } from "vitest/config";
import { randomBytes } from "node:crypto";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    fileParallelism: false,
    hookTimeout: 30000,
    testTimeout: 30000,
    env: {
      LOG_LEVEL: "silent",
      SESSION_SECRET: randomBytes(32).toString("hex"),
    },
  },
});
