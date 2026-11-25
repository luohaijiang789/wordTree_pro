import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const cwd = fileURLToPath(new URL("../", import.meta.url));
const children = [
  spawn(
    `${cwd}.venv/bin/python`,
    [
      "-m",
      "uvicorn",
      "app.main:app",
      "--app-dir",
      "services/api",
      "--host",
      "127.0.0.1",
      "--port",
      "8100",
      "--reload",
    ],
    { cwd, stdio: "inherit" },
  ),
  spawn("npm", ["run", "dev:web"], { cwd, stdio: "inherit" }),
];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill("SIGTERM");
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
for (const child of children) {
  child.on("error", () => stop(1));
  child.on("exit", (code) => stop(code ?? 1));
}
