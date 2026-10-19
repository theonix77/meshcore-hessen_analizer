import { defineConfig } from "vite";
export default defineConfig(({ mode }) => ({
  base: mode === "xampp" ? "/meshcore-analyzer/" : "/",
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": "http://127.0.0.1:8081",
      "/ws": { target: "ws://127.0.0.1:8081", ws: true },
    },
  },
  build: { sourcemap: false },
}));
