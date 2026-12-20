import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "sunday-school-hub",
    compatibilityDate: "2026-12-20",
    entrypoint: "./src/worker.js",
    assets: {
      runWorkerFirst: ["/api/*"],
    },
    env: {
      SCHEDULE_KV: bindings.kv({
        id: "8af1917350a3473db999b05cc5e47519",
      }),
    },
  },
});
