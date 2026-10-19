import { defineConfig } from "vite";

// Allow a single explicitly named XAMPP project directory without touching
// other virtual hosts. Vite emits correctly URL-encoded absolute asset paths.
const folder = process.env.ANALYZER_XAMPP_FOLDER || "meshcore-analyzer";
if (!/^[\\p{L}\\p{N}][\\p{L}\\p{N} _-]{0,79}$/u.test(folder) || folder !== folder.trim()) {
  throw new Error("ANALYZER_XAMPP_FOLDER muss ein einzelner, einfacher Verzeichnisname sein");
}
export default defineConfig(({ mode }) => ({
  base: mode === "xampp" ? `/${encodeURIComponent(folder)}/` : "/",
  server: {
    host: "127.0.0.1",
    proxy: {
      "/api": "http://127.0.0.1:8081",
      "/ws": { target: "ws://127.0.0.1:8081", ws: true },
    },
  },
  build: { sourcemap: false },
}));
