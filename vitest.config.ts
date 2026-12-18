import { defineConfig } from "vitest/config";
export default defineConfig({ test: { maxWorkers: 1, fileParallelism: false, setupFiles: ["tests/setup.ts"], include: ["core/**/*.test.ts", "checklist/**/*.test.ts", "app/src/**/*.test.ts", "tools/**/*.test.ts", "tests/**/*.test.ts", "supabase/functions/**/*.test.ts"], testTimeout: 30000 } });
