import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const next = path.join(root, "apps/web/.next");
const id = (await readFile(path.join(next, "BUILD_ID"), "utf8")).trim();
if (!/^[\w-]+$/.test(id)) throw new Error("Invalid build identifier");
const release = path.join(root, ".runtime/releases", id);
await mkdir(release, { recursive: true });
await cp(path.join(next, "standalone"), release, { recursive: true });
await cp(
  path.join(next, "static"),
  path.join(release, "apps/web/.next/static"),
  { recursive: true },
);
await cp(
  path.join(root, "apps/web/public"),
  path.join(release, "apps/web/public"),
  { recursive: true },
);
await writeFile(
  path.join(root, ".runtime/candidate.json"),
  JSON.stringify({ id, release }, null, 2),
);
console.log(
  `Standalone release prepared: ${id}. Activate with scripts/deploy.py.`,
);
