import { englishFinding, type FindingKey, type Values } from "../i18n/text";
import type { Finding } from "./types";

/** A finding's wording: English to store and search, and the key that shows it in any language. */
export function findingText(key: FindingKey, values?: Values): Pick<Finding, "title" | "detail" | "suggestion" | "localized"> {
  return { ...englishFinding(key, values), localized: { key, values } };
}
