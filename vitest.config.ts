import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";
import { defineConfig } from "vitest/config";

// Load .env for local runs; in CI the variables come from the workflow env.
// Empty values (e.g. `GOOGLE_GENERATIVE_AI_API_KEY=`) are treated as unset.
const fileEnv = Object.fromEntries(
  Object.entries(loadDotenv({ quiet: true, processEnv: {} }).parsed ?? {}).filter(([, v]) => v !== ""),
);

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" throws outside the react-server condition; tests run server code directly.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
      // Compiler-provided module; see tests/stubs/root-params.ts.
      "next/root-params": fileURLToPath(new URL("./tests/stubs/root-params.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tests never call Gemini (models are mocked), but the tutor refuses early
    // when no key is configured. A fixed placeholder keeps runs hermetic: the
    // same in CI and locally, and a real key can never be spent by a test.
    // The daily cap lives in the shared Redis (key tutor:day:<date>), which real
    // dev usage also increments; tests must not depend on how much the tutor was
    // used today, so the cap is effectively off here.
    env: {
      ...fileEnv,
      NODE_ENV: "test",
      GOOGLE_GENERATIVE_AI_API_KEY: "test-placeholder-key",
      TUTOR_DAILY_CAP: "1000000",
    },
    // Integration tests share the local Postgres/Redis; avoid cross-file interference.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
