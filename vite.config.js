import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
  build: {
    rollupOptions: {
      output: {
        // No manualChunks: splitting by node_modules directory used to assign
        // shared transitive deps (e.g. React internals) to the first importer's
        // chunk. That made react-dom depend on the three.js chunk and pulled
        // ~890KB into first-screen modulepreload. Rolldown's automatic
        // code-splitting keeps lazy routes' deps out of the entry graph.
      },
    },
  },
});
