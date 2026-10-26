import { defineConfig } from "vite";

// Allow a single explicitly named XAMPP project directory without touching
// other virtual hosts. Vite emits correctly URL-encoded absolute asset paths.
const folder = process.env.ANALYZER_XAMPP_FOLDER || "meshcore-analyzer";
if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,79}$/u.test(folder) || folder !== folder.trim()) {
  throw new Error("ANALYZER_XAMPP_FOLDER muss ein einzelner, einfacher Verzeichnisname sein");
}
export default defineConfig(({ mode }) => {
  const encodedFolder = encodeURIComponent(folder);
  return {
    base: mode === "xampp" ? `/${encodedFolder}/` : "/",
    plugins: mode === "xampp" && encodedFolder !== folder ? [{
      name: "xampp-encoded-asset-paths",
      transformIndexHtml(html: string) {
        // Vite normalizes an encoded base back to spaces in generated HTML.
        // Keep BASE_URL singly encoded in JavaScript, but make the two HTML
        // asset URLs safe for Apache directories whose names contain spaces.
        return html.replaceAll(`/${folder}/assets/`, `/${encodedFolder}/assets/`);
      },
    }] : [],
    server: {
      host: "127.0.0.1",
      proxy: {
        "/api": "http://127.0.0.1:8081",
        "/ws": { target: "ws://127.0.0.1:8081", ws: true },
      },
    },
    build: { sourcemap: false },
  };
});
