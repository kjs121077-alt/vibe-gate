import type { FindingText } from "../i18n/text";

export interface PromptFinding extends FindingText {
  file_path: string | null;
  line: number | null;
}

/**
 * The text an owner pastes into the AI tool that wrote the app. It has no field for the code
 * excerpt, so nothing from the source beyond file names and lines can end up in another tool.
 */
export function fixPrompt(intro: string, outro: string, findings: PromptFinding[]): string {
  const items = findings.map((f, i) => {
    const place = f.file_path ? ` (${f.file_path}${f.line ? `:${f.line}` : ""})` : "";
    return `${i + 1}. ${f.title}${place}\n   - ${f.detail}\n   - ${f.suggestion}`;
  });
  return [intro, ...items, outro].join("\n\n");
}
