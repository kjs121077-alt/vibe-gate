// Zips each folder in samples/ into samples/dist/, ready to upload in the portal.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { zipSync } from "fflate";

const root = new URL("../samples/", import.meta.url).pathname;
const base = decodeURIComponent(root);
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

mkdirSync(join(base, "dist"), { recursive: true });
for (const name of readdirSync(base).filter((n) => n !== "dist" && statSync(join(base, n)).isDirectory())) {
  const dir = join(base, name);
  const files = Object.fromEntries(walk(dir).map((path) => [relative(dir, path), new Uint8Array(readFileSync(path))]));
  // A fixed date keeps the zip, and so its SHA-256, the same on every build.
  writeFileSync(join(base, "dist", `${name}.zip`), zipSync(files, { mtime: new Date(2026, 0, 1) }));
  console.log(`samples/dist/${name}.zip`);
}
