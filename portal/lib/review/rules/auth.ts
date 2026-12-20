import { findingText } from "../finding";
import type { Finding, SourceFile } from "../types";
import { CODE_FILE, TEST_FILE, lineAt, lineText, stripComments } from "../text";

/** Calls that establish who the caller is. Matched after comments are removed. */
const AUTH_CALL =
  /\b(?:(?:require|ensure|assert)\w*(?:Auth|User|Session|Member|Login|SignedIn|Admin|Role)\w*|createServerAuth|getServerSession|getSession|getUser|currentUser|jwtVerify|verifyToken|verifyJwt|authenticate|(?:check|with|is)(?:Auth|User|Session|Member|Login|SignedIn|Admin|Role|Authenticated)\w*)\s*\(|\bawait\s+auth\s*\(/;

const PUBLIC_PATH = /(^|\/)(health|healthz|ping|status|login|logout|sign-?in|sign-?up|sign-?out|auth|webhooks?)(\/|$)/i;
const METHODS = "GET|POST|PUT|PATCH|DELETE";
const NEXT_ROUTE = /(^|\/)app\/(.*\/)?route\.[jt]sx?$/;
const NEXT_API_PAGE = /(^|\/)pages\/api\/.+\.[jt]sx?$/;
const MIDDLEWARE = /(^|\/)(middleware|proxy)\.[jt]s$/;

export function checkAuth(files: SourceFile[]): Finding[] {
  const code = files
    .filter((f) => CODE_FILE.test(f.path) && !TEST_FILE.test(f.path))
    .map((f) => ({ path: f.path, raw: f.content, content: stripComments(f.content) }));

  // Middleware that authenticates lowers severity rather than clearing the route: its matcher
  // may not cover the path, which this check cannot prove.
  const guarded = code.some((f) => MIDDLEWARE.test(f.path) && AUTH_CALL.test(f.content));
  const findings: Finding[] = [];

  const report = (file: (typeof code)[number], index: number, what: string, writes: boolean) => {
    const line = lineAt(file.raw, index);
    findings.push({
      source: "static",
      ruleId: "auth/missing",
      severity: guarded ? "low" : writes ? "critical" : "high",
      filePath: file.path,
      line,
      evidence: lineText(file.raw, line),
      ...findingText(guarded ? "authMiddleware" : "authMissing", { endpoint: what }),
    });
  };

  for (const file of code) {
    if (NEXT_ROUTE.test(file.path)) {
      const route = "/" + file.path.replace(/^.*?app\//, "").replace(/\/?route\.[jt]sx?$/, "");
      if (PUBLIC_PATH.test(route)) continue;
      const handler = new RegExp(`export\\s+(?:async\\s+)?(?:function\\s+|const\\s+)(${METHODS})\\b`, "g");
      const matches = [...file.content.matchAll(handler)];
      matches.forEach((m, i) => {
        const body = file.content.slice(m.index, matches[i + 1]?.index);
        if (!AUTH_CALL.test(body)) report(file, m.index, `${m[1]} ${route}`, m[1] !== "GET");
      });
    } else if (NEXT_API_PAGE.test(file.path)) {
      const route = "/" + file.path.replace(/^.*?pages\//, "").replace(/\.[jt]sx?$/, "");
      if (PUBLIC_PATH.test(route) || AUTH_CALL.test(file.content)) continue;
      report(file, Math.max(0, file.content.search(/export\s+default/)), route, true);
    } else {
      checkExpress(file, report);
      checkServerActions(file, report);
    }
  }
  return findings;
}

type Report = (file: { path: string; raw: string; content: string }, index: number, what: string, writes: boolean) => void;

const EXPRESS_GUARD = /\b\w*(?:auth|session|jwt|passport|protect|signedin|loggedin)\w*/i;

/** Express, Fastify and Hono style: app.get("/path", [guard,] handler) */
function checkExpress(file: { path: string; raw: string; content: string }, report: Report) {
  const routes = /\b(?:app|router|server|fastify|api)\.(get|post|put|patch|delete)\(\s*(["'`])(\/[^"'`]*)\2\s*,/g;
  const globalGuard = [...file.content.matchAll(/\b(?:app|router|server|api)\.use\(([^)\n]*)/g)].find((m) => EXPRESS_GUARD.test(m[1]));
  const matches = [...file.content.matchAll(routes)];
  matches.forEach((m, i) => {
    const [all, method, , path] = m;
    if (PUBLIC_PATH.test(path)) return;
    if (globalGuard && globalGuard.index < m.index) return;
    const rest = file.content.slice(m.index + all.length, matches[i + 1]?.index);
    // Everything before the handler's own parameters or arrow is middleware.
    const beforeHandler = rest.slice(0, Math.max(0, rest.search(/(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|\w+\s*=>)/)));
    if (EXPRESS_GUARD.test(beforeHandler) || AUTH_CALL.test(rest)) return;
    report(file, m.index, `${method.toUpperCase()} ${path}`, method !== "get");
  });
}

/** A "use server" module's exports are public HTTP endpoints, which is easy to miss. */
function checkServerActions(file: { path: string; raw: string; content: string }, report: Report) {
  if (!/^\s*["']use server["']/.test(file.content)) return;
  const matches = [...file.content.matchAll(/export\s+async\s+function\s+(\w+)/g)];
  matches.forEach((m, i) => {
    if (/sign-?_?(in|up|out)|log(in|out)/i.test(m[1])) return;
    if (!AUTH_CALL.test(file.content.slice(m.index, matches[i + 1]?.index))) report(file, m.index, `${m[1]}()`, true);
  });
}
