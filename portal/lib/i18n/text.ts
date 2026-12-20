import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";

export type Values = Record<string, string | number>;
export type ErrorKey = keyof typeof en.errors;
export type FindingKey = keyof typeof en.findings;
export type SummaryKey = keyof typeof en.aiSummary;

/** Something to tell the user, without choosing a language yet. */
export interface UserText {
  key: ErrorKey;
  values?: Values;
}

export interface FindingText {
  title: string;
  detail: string;
  suggestion: string;
}

/** How stored text is shown in another language than the English kept beside it. */
export type Localized<K extends string, T> = { key: K; values?: Values } | { ko: T };

const translate = createTranslator({ locale: "en", messages: en }) as unknown as (key: string, values?: Values) => string;

export const englishError = ({ key, values }: UserText): string => translate(`errors.${key}`, values).trim();
export const englishSummary = (key: SummaryKey, values?: Values): string => translate(`aiSummary.${key}`, values);
export const englishFinding = (key: FindingKey, values?: Values): FindingText => ({
  title: translate(`findings.${key}.title`, values),
  detail: translate(`findings.${key}.detail`, values),
  suggestion: translate(`findings.${key}.suggestion`, values),
});

/** Refused for a reason the user can act on. `message` is English, for logs; the UI translates `text`. */
export class UserError extends Error {
  readonly text: UserText;
  constructor(key: ErrorKey, values?: Values) {
    super(englishError({ key, values }));
    this.text = { key, values };
  }
}
