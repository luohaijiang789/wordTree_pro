import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const server = path.join(root, ".runtime/current/apps/web/server.js");
const child = spawn(process.execPath, [server], {
  cwd: root,
  env: {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: process.env.WEB_HOST || "0.0.0.0",
    PORT: process.env.WEB_PORT || "3000",
  },
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("error", () => {
  console.error(
    "Cannot start prepared release. Run npm run build and scripts/deploy.py first.",
  );
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
