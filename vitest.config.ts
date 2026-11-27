import { defineConfig } from "vitest/config";
import path from "node:path";

const at = (p: string) => path.resolve(import.meta.dirname, p);

export default defineConfig({
  resolve: { alias: { "@": at("src"), "server-only": at("tests/stubs/server-only.ts") } },
  test: { include: ["tests/**/*.test.ts"], fileParallelism: false, env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "" } },
});
