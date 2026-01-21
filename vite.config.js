import { defineConfig } from "vite";

// Cloudflare Pages deploys at the site root by default.
export default defineConfig({
  build: {
    target: "es2022",
    outDir: "dist"
  }
});

