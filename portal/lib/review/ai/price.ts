interface Rate {
  input: number;
  output: number;
}

/**
 * USD per million tokens through the Japan inference profiles, read from the AWS Price List for
 * ap-northeast-1 on 2026-12-17. AWS bills what it bills: a figure from this table is an estimate.
 */
const PRICES: Record<string, { base: Rate; long?: Rate }> = {
  "jp.anthropic.claude-opus-5-5": { base: { input: 4.4, output: 22 } },
  "jp.anthropic.claude-sonnet-5-5": { base: { input: 2.2, output: 11 } },
  "jp.anthropic.claude-haiku-5-5": { base: { input: 0.11, output: 0.55 }, long: { input: 0.55, output: 2.75 } },
};
/** A longer prompt is billed at the long rate as a whole, output included. */
const LONG_PROMPT_TOKENS = 100_000;

/** Undefined when the price is not known, so that an unknown cost is never shown as zero. */
export function estimateCost(model: string | null, usage: { inputTokens: number; outputTokens: number }): number | undefined {
  const price = model && Object.hasOwn(PRICES, model) ? PRICES[model] : undefined;
  if (!price) return undefined;
  const rate = (usage.inputTokens > LONG_PROMPT_TOKENS && price.long) || price.base;
  return (usage.inputTokens * rate.input + usage.outputTokens * rate.output) / 1_000_000;
}

/** The longest prompt whose cost, with the whole answer used, stays within `maxUsd`. */
export function affordableInput(model: string, maxUsd: number, outputTokens: number): number {
  const price = Object.hasOwn(PRICES, model) ? PRICES[model] : undefined;
  if (!price) return 0;
  const within = (rate: Rate) => Math.max(0, Math.floor((maxUsd * 1_000_000 - outputTokens * rate.output) / rate.input));
  const short = within(price.base);
  if (!price.long || short <= LONG_PROMPT_TOKENS) return short;
  return Math.max(LONG_PROMPT_TOKENS, within(price.long));
}
