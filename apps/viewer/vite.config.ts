import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  root: "./src",
  publicDir: "./public",
  server: {
    host: "0.0.0.0",
    port: 3210,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4210,
    strictPort: true,
  },
  build: {
    outDir: "../../dist/apps/viewer",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: "./src/index.html",
      },
    },
  },
  plugins: [tailwindcss()],
});
