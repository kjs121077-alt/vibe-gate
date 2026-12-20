import "server-only";
import { getLocale, getTranslations } from "next-intl/server";
import type { FindingText, UserText, Values } from "./text";

type Stored = { key?: unknown; values?: Values; ko?: unknown } | null;

/** Shows stored or thrown text in the reader's language, and the stored English when it cannot. */
export async function getText() {
  const locale = await getLocale();
  const t = (await getTranslations()) as unknown as { (key: string, values?: Values): string; has(key: string): boolean };
  const known = (stored: unknown, path: (key: string) => string): { key: string; values?: Values } | null => {
    const s = stored as Stored;
    return typeof s?.key === "string" && t.has(path(s.key)) ? { key: s.key, values: s.values } : null;
  };
  return {
    error: (text: UserText) => t(`errors.${text.key}`, text.values).trim(),
    storedError(stored: unknown, english: string | null): string | null {
      const text = known(stored, (key) => `errors.${key}`);
      return text ? t(`errors.${text.key}`, text.values).trim() : english;
    },
    summary(stored: unknown, english: string): string {
      const text = known(stored, (key) => `aiSummary.${key}`);
      if (text) return t(`aiSummary.${text.key}`, text.values);
      const ko = (stored as Stored)?.ko;
      return locale === "ko" && typeof ko === "string" ? ko : english;
    },
    finding(stored: unknown, english: FindingText): FindingText {
      const text = known(stored, (key) => `findings.${key}.title`);
      if (text) {
        const part = (name: keyof FindingText) => t(`findings.${text.key}.${name}`, text.values);
        return { title: part("title"), detail: part("detail"), suggestion: part("suggestion") };
      }
      const ko = (stored as Stored)?.ko as Partial<FindingText> | undefined;
      return locale === "ko" && ko?.title && ko.detail && ko.suggestion ? { title: ko.title, detail: ko.detail, suggestion: ko.suggestion } : english;
    },
  };
}
