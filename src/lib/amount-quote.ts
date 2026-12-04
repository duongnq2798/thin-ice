/**
 * Pure helpers for the token page's "How much do you hold?" box and its "In plain words" line.
 * No I/O and no server imports: the box is a client component. Every number these helpers print comes from
 * the reader's own input, the CoinGecko price already on the page, or one live Jupiter quote from /api/quote.
 */
import { amount, keepText, missingText, usd } from "./format";
import { decimalToRaw, rawForUsdAtPrice } from "./token-math";

export type AmountMode = "usd" | "token";

export type ParsedAmount = { ok: true; decimal: string; value: number } | { ok: false; reason: "empty" | "invalid" | "zero" };

/** One plain positive number: "300", "$1,250.50", ".5". No signs, exponents, hex or words. */
export function parseAmount(input: string): ParsedAmount {
  const typed = input.trim().replace(/^\$\s*/, "").trim();
  if (typed === "") return { ok: false, reason: "empty" };
  // Commas only as thousands groups ("12,345.6"). "1,5" (a decimal comma on many keyboards) is refused, never read as 15.
  if (typed.includes(",") && !/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(typed)) return { ok: false, reason: "invalid" };
  const s = typed.replace(/,/g, "");
  const m = s.match(/^(\d*)(?:\.(\d*))?$/);
  if (!m || (m[1] === "" && (m[2] ?? "") === "")) return { ok: false, reason: "invalid" };
  const whole = (m[1] || "0").replace(/^0+(?=\d)/, "");
  const frac = m[2] ?? "";
  const decimal = frac === "" ? whole : `${whole}.${frac}`;
  const value = Number(decimal);
  if (!Number.isFinite(value)) return { ok: false, reason: "invalid" };
  if (value === 0) return { ok: false, reason: "zero" };
  return { ok: true, decimal, value };
}

const U64_MAX = BigInt("18446744073709551615");

export type AmountRequest =
  | { ok: true; amountRaw: string; screenUsd: number | null; tokens: number }
  | { ok: false; reason: "no-price" | "too-small" | "too-large" };

/**
 * The raw token amount to quote, and what it is worth at the CoinGecko price.
 * Dollars become tokens at that price (the same conversion as the ladder rows); token amounts use exact string math.
 */
export function amountRequest(mode: AmountMode, decimal: string, priceUsd: number | null, decimals: number): AmountRequest {
  const value = Number(decimal);
  const hasPrice = priceUsd !== null && priceUsd > 0;
  let amountRaw: string;
  let screenUsd: number | null;
  let tokens: number;
  if (mode === "usd") {
    if (!hasPrice) return { ok: false, reason: "no-price" };
    amountRaw = rawForUsdAtPrice(value, priceUsd, decimals);
    screenUsd = value;
    tokens = value / priceUsd;
  } else {
    amountRaw = decimalToRaw(decimal, decimals);
    screenUsd = hasPrice ? value * priceUsd : null;
    tokens = value;
  }
  if (amountRaw === "0") return { ok: false, reason: "too-small" };
  if (BigInt(amountRaw) > U64_MAX) return { ok: false, reason: "too-large" };
  // The quote is for amountRaw, rounded or truncated to whole base units. When that moves the amount by more than
  // 0.01% (10× finer than the 0.1% the page prints), describe the amount actually quoted, so the keep % compares
  // like with like. Below that, the typed amount is kept so the label reads "$500", not "$500.00".
  const quotedTokens = Number(amountRaw) / 10 ** decimals;
  if (Math.abs(quotedTokens - tokens) / tokens > 1e-4) {
    tokens = quotedTokens;
    screenUsd = hasPrice ? quotedTokens * priceUsd : null;
  }
  return { ok: true, amountRaw, screenUsd, tokens };
}

/** "$300" for whole dollars, "$12.50" or "$1,234.56" when cents were typed, "$25,000" above $1k. */
function saleLabel(n: number): string {
  if (Number.isInteger(n)) return n < 1000 ? `$${n}` : usd(n);
  if (n < 1) return usd(n);
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export interface QuoteDescription {
  /** "A $300 sale keeps 99.6% · $298.80" */
  headline: string;
  /** Quote out ÷ screen value; null without a price. */
  ratio: number | null;
  /** "Worth $2,020 at the CoinGecko price." (token amounts only) */
  worth: string | null;
  /** "$1.20 (0.4%) less than the CoinGecko price says it is worth." Null when nothing is missing or there is no price. */
  gap: string | null;
}

/** Words for one live quote. `symbol` must already be display-safe. */
export function describeQuote(q: { mode: AmountMode; symbol: string; screenUsd: number | null; tokens: number; outUsdc: number }): QuoteDescription {
  const ratio = q.screenUsd !== null && q.screenUsd > 0 ? q.outUsdc / q.screenUsd : null;
  const subject = q.mode === "usd" && q.screenUsd !== null ? `A ${saleLabel(q.screenUsd)} sale` : `Selling ${amount(q.tokens)} ${q.symbol}`;
  const headline = ratio === null ? `${subject} gets ${usd(q.outUsdc)}` : `${subject} keeps ${keepText(ratio)} · ${usd(q.outUsdc)}`;
  const worth = q.mode === "token" && q.screenUsd !== null ? `Worth ${usd(q.screenUsd)} at the CoinGecko price.` : null;
  const gap =
    ratio !== null && ratio < 1 && q.screenUsd !== null
      ? `${usd(q.screenUsd - q.outUsdc)} (${missingText(1 - ratio)}) less than the CoinGecko price says it is worth.`
      : null;
  return { headline, ratio, worth, gap };
}

/**
 * The token page's "In plain words" line (at most 2 sentences, 40 words), from the headroom search and the ladder.
 * Headroom wording per the plan: "at least $X (under $Y)".
 */
export function tokenPlainWords(
  h: { target: number; okUsd: number | null; failUsd: number | null; capped: boolean },
  ladder: ReadonlyArray<{ sizeUsd: number; ratio: number | null; status: "ok" | "no-route" | "error" }>,
  fmt: (n: number) => string,
): string | null {
  const target = `${Math.round(h.target * 100)}%`;
  let first: string;
  if (h.capped && h.okUsd !== null) first = `Even a single ${fmt(h.okUsd)} sale gets back ${target} or more of its screen value.`;
  else if (h.okUsd === null && h.failUsd !== null) first = `Even a ${fmt(h.failUsd)} sale gets back less than ${target} of its screen value.`;
  else if (h.okUsd !== null && h.failUsd !== null)
    first = `The largest single sale that gets back ${target} or more of its screen value is at least ${fmt(h.okUsd)} (under ${fmt(h.failUsd)}).`;
  else return null;

  const top = ladder[ladder.length - 1];
  let second = "";
  if (top && !h.capped) {
    if (top.status === "ok" && top.ratio !== null) second = ` A ${fmt(top.sizeUsd)} sale keeps ${keepText(top.ratio)}.`;
    else if (top.status === "no-route") second = ` Jupiter found no way to sell ${fmt(top.sizeUsd)} in one go.`;
  }
  return first + second;
}
