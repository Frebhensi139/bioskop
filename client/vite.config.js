import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    host: true, // Memungkinkan akses dari HP dalam jaringan Wi-Fi yang sama untuk tes mobile
  },
  build: {
    outDir: "dist",
    target: "es2020",
  },
});
