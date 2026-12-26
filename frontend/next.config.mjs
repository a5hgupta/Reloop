import { existsSync } from "node:fs";
// env files stay in the project root, shared with the worker
for (const name of [".env.local", ".env"]) {
  const file = new URL(`../${name}`, import.meta.url);
  if (existsSync(file)) process.loadEnvFile(file);
}
export default { poweredByHeader: false, async headers() { return [{ source: "/:path*", headers: [
  { key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" }, { key: "Strict-Transport-Security", value: "max-age=31536000" }] }]; } };
