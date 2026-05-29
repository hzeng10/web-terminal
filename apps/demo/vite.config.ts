import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: "web-terminal-core/styles.css",
        replacement: resolve(__dirname, "../../packages/core/styles.css"),
      },
      {
        find: "web-terminal-react/styles.css",
        replacement: resolve(__dirname, "../../packages/react/styles.css"),
      },
      {
        find: "web-terminal-core",
        replacement: resolve(__dirname, "../../packages/core/src/index.ts"),
      },
      {
        find: "web-terminal-react",
        replacement: resolve(__dirname, "../../packages/react/src/index.ts"),
      },
    ],
  },
  server: {
    port: 5173,
  },
});
