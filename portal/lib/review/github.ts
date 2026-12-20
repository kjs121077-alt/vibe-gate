import { MAX_ARCHIVE_BYTES, SourceError } from "./source";

export interface RepoRef {
  owner: string;
  repo: string;
  ref: string;
}

/** Accepts https://github.com/owner/repo and …/tree/branch. Any other host or form is refused. */
export function parseRepoUrl(input: string): RepoRef {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new SourceError("repoUrlFull");
  }
  const [owner, rawRepo, tree, ...ref] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const repo = rawRepo?.replace(/\.git$/, "");
  const ok =
    url.protocol === "https:" && url.host === "github.com" && !url.username && !url.password &&
    /^[A-Za-z0-9-]{1,39}$/.test(owner ?? "") && /^(?!\.+$)[\w.-]{1,100}$/.test(repo ?? "") &&
    (tree === undefined || (tree === "tree" && /^(?!.*\.\.)[\w./-]{1,200}$/.test(ref.join("/"))));
  if (!ok) throw new SourceError("repoUrlGithub");
  return { owner, repo, ref: ref.join("/") || "HEAD" };
}

/**
 * Downloads one exact commit. The commit is resolved first, so a push made during the review
 * cannot change what was reviewed. Requests only ever go to GitHub's own two hosts.
 */
export async function fetchRepo({ owner, repo, ref }: RepoRef, get: typeof fetch = fetch): Promise<{ commitSha: string; bytes: Uint8Array }> {
  const options = { redirect: "error", cache: "no-store", headers: { "user-agent": "vibe-gate" } } as const;
  const commit = await get(`https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(ref)}`, {
    ...options,
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!commit) throw new SourceError("githubSilent");
  if (commit.status === 403 || commit.status === 429) throw new SourceError("githubLimit");
  if (!commit.ok) throw new SourceError("repoNotFound");
  const { sha } = (await commit.json()) as { sha?: unknown };
  if (typeof sha !== "string" || !/^[0-9a-f]{40}$/.test(sha)) throw new SourceError("githubUnexpected");

  const archive = await get(`https://codeload.github.com/${owner}/${repo}/zip/${sha}`, { ...options, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!archive?.ok || !archive.body) throw new SourceError("repoDownload");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const chunk of archive.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.byteLength;
      if (size > MAX_ARCHIVE_BYTES) throw new SourceError("repoTooLarge", { limit: MAX_ARCHIVE_BYTES / 1024 / 1024 });
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof SourceError) throw error;
    throw new SourceError("repoInterrupted");
  }
  return { commitSha: sha, bytes: new Uint8Array(Buffer.concat(chunks)) };
}
