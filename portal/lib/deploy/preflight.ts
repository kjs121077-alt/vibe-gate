import { unzipSync } from "fflate";
import type { UserText } from "../i18n/text";
import { readArchive, SourceError } from "../review/source";

/** Files a browser displays and nothing executes. The review lists them as not read. */
const ASSET = /\.(png|jpe?g|gif|webp|avif|ico|icns|pdf|woff2?|ttf|otf|eot|mp[34]|mov|webm)$/i;
const LOCKFILE = "package-lock.json";
const REGISTRY = "https://registry.npmjs.org/";

/** What the build service runs. The portal sets this, never the submitted source. */
export const BUILD = {
  InstallCommand: "npm ci",
  BuildCommand: "npx --yes @aws-amplifygen3/adapter-nextjs@1.1.0",
  OutputDirectory: ".amplify",
} as const;

/**
 * Says why an approved archive cannot be deployed as it is, or null when it can.
 *
 * The exact approved bytes are uploaded, so a file the review skipped would be deployed
 * without anyone having read it. Such archives are refused here.
 */
export function deployBlocker(bytes: Uint8Array): UserText | null {
  const names: string[] = [];
  let lock: Uint8Array | undefined;
  try {
    lock = unzipSync(bytes, {
      filter(entry) {
        names.push(entry.name);
        return entry.name === LOCKFILE && entry.originalSize <= 10 * 1024 * 1024;
      },
    })[LOCKFILE];
  } catch {
    return { key: "archiveUnreadable" };
  }
  if (new Set(names).size !== names.length) return { key: "archiveRepeatedPath" };
  if (names.some((n) => n.startsWith("__MACOSX/"))) return { key: "archiveMacosx" };
  if (!names.includes("package.json")) return { key: "archiveWrapped" };

  let tree;
  try {
    tree = readArchive(bytes);
  } catch (error) {
    return error instanceof SourceError ? error.text : { key: "archiveUnreadable" };
  }
  const unread = tree.skipped.find((f) => f.path !== LOCKFILE && !(f.reason === "binary" && ASSET.test(f.path)));
  if (unread) return { key: "archiveUnread", values: { path: unread.path } };

  const config = names.find((n) => /^(amplify\.jsonc?|\.npmrc)$/i.test(n));
  if (config) return { key: "archiveConfig", values: { file: config } };

  let dependencies: Record<string, unknown>;
  try {
    const manifest = JSON.parse(tree.files.find((f) => f.path === "package.json")!.content);
    dependencies = { ...manifest.dependencies };
  } catch {
    return { key: "manifestInvalid" };
  }
  if (!dependencies.next) return { key: "onlyNext" };
  return lockBlocker(lock);
}

/** Without a lockfile the build would pick package versions nobody has seen. */
function lockBlocker(lock: Uint8Array | undefined): UserText | null {
  if (!lock) return { key: "lockMissing" };
  let packages: Record<string, { resolved?: string; link?: boolean }>;
  try {
    packages = JSON.parse(new TextDecoder().decode(lock)).packages;
    if (!packages || typeof packages !== "object") throw new Error("no packages");
  } catch {
    return { key: "lockUnreadable" };
  }
  for (const [path, entry] of Object.entries(packages)) {
    if (entry.link || (entry.resolved && !entry.resolved.startsWith(REGISTRY))) {
      return { key: "lockForeign", values: { name: path || "package" } };
    }
  }
  return null;
}
