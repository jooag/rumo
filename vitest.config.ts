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
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: { ...fileEnv, NODE_ENV: "test" },
    // Integration tests share the local Postgres/Redis; avoid cross-file interference.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
