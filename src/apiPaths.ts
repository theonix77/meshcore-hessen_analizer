// Vite substitutes BASE_URL at build time. Supports both domain root and XAMPP subdirectory.
export const apiBase = `${import.meta.env.BASE_URL}api/`;
export function wsStatusUrl() {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${location.host}${import.meta.env.BASE_URL}ws/status`;
}
