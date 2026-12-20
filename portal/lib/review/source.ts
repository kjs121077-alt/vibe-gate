import { unzipSync } from "fflate";
import { UserError } from "../i18n/text";
import type { SkippedFile, SourceFile, SourceTree } from "./types";

export const MAX_ARCHIVE_BYTES = 4 * 1024 * 1024;
export const MAX_ENTRIES = 3000;
export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

/** A problem with what the user submitted. */
export class SourceError extends UserError {}

const DEPENDENCY_DIR = /(^|\/)(node_modules|\.git|\.next|\.amplify|vendor\/bundle|__pycache__|\.venv)\//;
const NOISE = /(^|\/)(\.DS_Store|__MACOSX\/.*)$/;
const BINARY_EXT = /\.(png|jpe?g|gif|webp|avif|ico|icns|pdf|zip|gz|tgz|woff2?|ttf|otf|eot|mp[34]|mov|webm|wasm|jar|exe|dll|so|dylib|db|sqlite)$/i;

/**
 * Reads a source zip in memory. Nothing is written to disk and nothing in it is executed.
 * Everything that is not read is listed in `skipped`, so the review can say what it missed.
 */
export function readArchive(bytes: Uint8Array): SourceTree {
  if (bytes.byteLength > MAX_ARCHIVE_BYTES) {
    throw new SourceError("zipTooLarge", { limit: MAX_ARCHIVE_BYTES / 1024 / 1024 });
  }
  const skipped: SkippedFile[] = [];
  const skippedDirs = new Set<string>();
  let entries = 0;
  let total = 0;
  let unpacked: Record<string, Uint8Array>;
  try {
    unpacked = unzipSync(bytes, {
      filter(entry) {
        if (++entries > MAX_ENTRIES) throw new SourceError("zipEntries", { limit: MAX_ENTRIES });
        const path = entry.name;
        if (path.endsWith("/") || NOISE.test(path)) return false;
        if (path.startsWith("/") || path.includes("\\") || path.split("/").includes("..")) {
          throw new SourceError("zipUnsafePath");
        }
        const dir = DEPENDENCY_DIR.exec(path);
        if (dir) {
          skippedDirs.add(path.slice(0, dir.index + dir[0].length));
          return false;
        }
        if (BINARY_EXT.test(path)) {
          skipped.push({ path, reason: "binary" });
          return false;
        }
        if (entry.originalSize > MAX_FILE_BYTES) {
          skipped.push({ path, reason: "too_large" });
          return false;
        }
        total += entry.originalSize;
        if (total > MAX_TOTAL_BYTES) throw new SourceError("zipUnpacksLarge");
        return true;
      },
    });
  } catch (error) {
    if (error instanceof SourceError) throw error;
    throw new SourceError("zipUnreadable");
  }

  const files: SourceFile[] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (const [path, data] of Object.entries(unpacked)) {
    try {
      if (data.includes(0)) throw new Error("binary");
      files.push({ path, content: decoder.decode(data) });
    } catch {
      skipped.push({ path, reason: "binary" });
    }
  }
  for (const path of skippedDirs) skipped.push({ path, reason: "dependency" });
  if (files.length === 0) throw new SourceError("zipEmpty");
  return stripCommonRoot({ files, skipped });
}

/** GitHub and most zip tools wrap everything in one folder; drop it so paths read naturally. */
function stripCommonRoot(tree: SourceTree): SourceTree {
  const all = [...tree.files, ...tree.skipped];
  const root = all[0].path.split("/")[0] + "/";
  if (!all.every((f) => f.path.startsWith(root) && f.path.length > root.length)) return sorted(tree);
  const cut = <T extends { path: string }>(f: T): T => ({ ...f, path: f.path.slice(root.length) });
  return sorted({ files: tree.files.map(cut), skipped: tree.skipped.map(cut) });
}

function sorted(tree: SourceTree): SourceTree {
  const byPath = (a: { path: string }, b: { path: string }) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return { files: [...tree.files].sort(byPath), skipped: [...tree.skipped].sort(byPath) };
}
