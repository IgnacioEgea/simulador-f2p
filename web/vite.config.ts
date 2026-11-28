import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    // El motor vive en ../engine y se importa desde su código fuente.
    alias: { "@motor": fileURLToPath(new URL("../engine/src/index.ts", import.meta.url)) },
  },
  server: { fs: { allow: [".."] } },
  build: { target: "es2020", sourcemap: true },
  worker: { format: "es" },
  test: { include: ["test/**/*.test.ts"] },
});
