export function lineAt(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (content.charCodeAt(i) === 10) line++;
  return line;
}

export function lineText(content: string, line: number): string {
  return (content.split("\n")[line - 1] ?? "").trim().slice(0, 200);
}

export const CODE_FILE = /\.(m?[jt]sx?|c[jt]s|vue|svelte|astro)$/i;
export const LOCK_FILE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lock)$/;
export const TEST_FILE = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[a-z]+$/i;

/**
 * Blanks out // and block comments, keeping every offset and line number. A check must not
 * accept "// TODO: call requireUser()" as proof that a route is protected.
 */
export function stripComments(code: string): string {
  let out = "";
  let i = 0;
  let quote = "";
  while (i < code.length) {
    const c = code[i];
    const next = code[i + 1];
    if (quote) {
      if (c === "\\") {
        out += c + (next ?? "");
        i += 2;
        continue;
      }
      // An unclosed ' or " ends with its line (an apostrophe in JSX text, for example).
      if (c === quote || (c === "\n" && quote !== "`")) quote = "";
      out += c;
      i++;
    } else if (c === "/" && next === "/" && code[i - 1] !== ":") {
      while (i < code.length && code[i] !== "\n") {
        out += " ";
        i++;
      }
    } else if (c === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? code.length : end + 2;
      for (; i < stop; i++) out += code[i] === "\n" ? "\n" : " ";
    } else {
      if (c === "'" || c === '"' || c === "`") quote = c;
      out += c;
      i++;
    }
  }
  return out;
}
