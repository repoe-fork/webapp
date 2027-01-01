import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  base: "/webapp",
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    exclude: ["@sqlite.org/sqlite-wasm"],
  },
  worker: {
    format: "es",
  },
  server: {
    host: true,
    proxy: {
      "/webapp/poe1/dat.sqlite": {
        target: "https://repoe-fork.github.io/dat-export/poe",
        changeOrigin: true,
        rewrite: (path) => path.replace("/webapp/poe1", ""),
        headers: { "accept-encoding": "identity" },
      },
      "/webapp/poe2/dat.sqlite": {
        target: "https://repoe-fork.github.io/dat-export/poe2",
        changeOrigin: true,
        rewrite: (path) => path.replace("/webapp/poe2", ""),
        headers: { "accept-encoding": "identity" },
      },
    },
  },
  test: {
    environment: "jsdom",
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/e2e/**",
      "**/.{idea,git,cache,output,temp}/**",
    ],
  },
});
