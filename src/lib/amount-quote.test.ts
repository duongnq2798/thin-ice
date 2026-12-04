import { describe, expect, it } from "vitest";
import { amountRequest, describeQuote, parseAmount, tokenPlainWords } from "./amount-quote";
import { usd } from "./format";

const fmt = (n: number) => usd(n, { compact: true });

describe("parseAmount", () => {
  it("accepts plain numbers, a leading $, spaces and thousands commas", () => {
    expect(parseAmount("300")).toEqual({ ok: true, decimal: "300", value: 300 });
    expect(parseAmount(" $1,250.50 ")).toEqual({ ok: true, decimal: "1250.50", value: 1250.5 });
    expect(parseAmount("$ 10000")).toEqual({ ok: true, decimal: "10000", value: 10000 });
    expect(parseAmount(".5")).toEqual({ ok: true, decimal: "0.5", value: 0.5 });
    expect(parseAmount("5.")).toEqual({ ok: true, decimal: "5", value: 5 });
  });

  it("says empty for nothing typed", () => {
    expect(parseAmount("")).toEqual({ ok: false, reason: "empty" });
    expect(parseAmount("  $ ")).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects anything that is not one plain positive number", () => {
    for (const bad of ["-5", "1e5", "abc", "1.2.3", "12abc", "0x10", "1,2,3.4.5", "Infinity", "NaN", "$$5"]) {
      expect(parseAmount(bad)).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("accepts commas only as thousands groups, so a decimal comma is never read as a bigger number", () => {
    expect(parseAmount("12,345,678")).toEqual({ ok: true, decimal: "12345678", value: 12345678 });
    for (const bad of ["1,5", "1.234,56", "1,25", "12,34,567", ",5"]) {
      expect(parseAmount(bad)).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("says zero for zero", () => {
    expect(parseAmount("0")).toEqual({ ok: false, reason: "zero" });
    expect(parseAmount("0.000")).toEqual({ ok: false, reason: "zero" });
  });
});

describe("amountRequest", () => {
  // Bonk on 4 Dec: $0.00000202, 5 decimals.
  const bonk = { priceUsd: 0.00000202, decimals: 5 };

  it("turns dollars into a raw token amount at the CoinGecko price", () => {
    const r = amountRequest("usd", parseOk("300"), bonk.priceUsd, bonk.decimals);
    expect(r).toEqual({ ok: true, amountRaw: String(Math.round((300 / 0.00000202) * 1e5)), screenUsd: 300, tokens: 300 / 0.00000202 });
  });

  it("uses exact string math for token amounts and prices them at the CoinGecko price", () => {
    const r = amountRequest("token", parseOk("1234.567891"), 2, 6);
    expect(r).toEqual({ ok: true, amountRaw: "1234567891", screenUsd: 1234.567891 * 2, tokens: 1234.567891 });
  });

  it("needs a price for a dollar amount, but not for a token amount", () => {
    expect(amountRequest("usd", parseOk("300"), null, 6)).toEqual({ ok: false, reason: "no-price" });
    expect(amountRequest("usd", parseOk("300"), 0, 6)).toEqual({ ok: false, reason: "no-price" });
    expect(amountRequest("token", parseOk("10"), null, 6)).toEqual({ ok: true, amountRaw: "10000000", screenUsd: null, tokens: 10 });
  });

  it("prices the raw amount actually quoted when rounding to whole base units changes it", () => {
    // 0 decimals at $150: "$100" can only be quoted as 1 whole token, worth $150.
    expect(amountRequest("usd", parseOk("100"), 150, 0)).toEqual({ ok: true, amountRaw: "1", screenUsd: 150, tokens: 1 });
    // "1.9" of a 0-decimal token is quoted as 1 token.
    expect(amountRequest("token", parseOk("1.9"), 150, 0)).toEqual({ ok: true, amountRaw: "1", screenUsd: 150, tokens: 1 });
  });

  it("says too small when the amount is under one base unit", () => {
    expect(amountRequest("token", parseOk("0.0000001"), 1, 6)).toEqual({ ok: false, reason: "too-small" });
    expect(amountRequest("usd", parseOk("0.000001"), 1000, 2)).toEqual({ ok: false, reason: "too-small" });
  });

  it("says too large past what a Solana token amount can hold (u64)", () => {
    expect(amountRequest("token", parseOk("18446744073709.551615"), 1, 6)).toMatchObject({ ok: true, amountRaw: "18446744073709551615" });
    expect(amountRequest("token", parseOk("18446744073709.551616"), 1, 6)).toEqual({ ok: false, reason: "too-large" });
    expect(amountRequest("usd", parseOk("1000000000000"), 0.00000202, 5)).toEqual({ ok: false, reason: "too-large" });
  });
});

describe("describeQuote", () => {
  it("reads like the plan's example for a dollar amount", () => {
    const d = describeQuote({ mode: "usd", symbol: "Bonk", screenUsd: 300, tokens: 148_514_851, outUsdc: 298.8 });
    expect(d.headline).toBe("A $300 sale keeps 99.6% · $298.80");
    expect(d.ratio).toBeCloseTo(0.996, 6);
    expect(d.gap).toBe("$1.20 (0.4%) less than the CoinGecko price says it is worth.");
  });

  it("names the token amount when the reader typed tokens", () => {
    const d = describeQuote({ mode: "token", symbol: "Bonk", screenUsd: 2020, tokens: 1_000_000_000, outUsdc: 1919 });
    expect(d.headline).toBe("Selling 1,000,000,000 Bonk keeps 95.0% · $1,919");
    expect(d.worth).toBe("Worth $2,020 at the CoinGecko price.");
    expect(d.gap).toBe("$101.00 (5.0%) less than the CoinGecko price says it is worth.");
  });

  it("keeps cents on a sale label only when they were typed", () => {
    expect(describeQuote({ mode: "usd", symbol: "X", screenUsd: 12.5, tokens: 1, outUsdc: 12.5 }).headline).toBe("A $12.50 sale keeps 100% · $12.50");
    expect(describeQuote({ mode: "usd", symbol: "X", screenUsd: 25_000, tokens: 1, outUsdc: 19_030 }).headline).toBe("A $25,000 sale keeps 76.1% · $19,030");
  });

  it("keeps typed cents above $1,000 too, so the label is the number the reader typed", () => {
    expect(describeQuote({ mode: "usd", symbol: "X", screenUsd: 1234.56, tokens: 1, outUsdc: 1200 }).headline).toMatch(/^A \$1,234\.56 sale/);
  });

  it("never rounds a loss up to 100% missing, nor a tiny return down to 0%", () => {
    const d = describeQuote({ mode: "usd", symbol: "X", screenUsd: 1_000_000, tokens: 1, outUsdc: 65 });
    expect(d.headline).toBe("A $1,000,000 sale keeps under 0.1% · $65.00");
    expect(d.gap).toBe("$999,935 (99.99%) less than the CoinGecko price says it is worth.");
  });

  it("says nothing is missing when the quote pays the screen price or more", () => {
    const d = describeQuote({ mode: "usd", symbol: "AISM", screenUsd: 3.91, tokens: 1, outUsdc: 4.17 });
    expect(d.headline).toBe("A $3.91 sale keeps 100% (+6.6% above screen price) · $4.17");
    expect(d.gap).toBeNull();
  });

  it("gives only the quote, with no keep share, when there is no price to compare with", () => {
    const d = describeQuote({ mode: "token", symbol: "X", screenUsd: null, tokens: 10, outUsdc: 4.2 });
    expect(d.headline).toBe("Selling 10 X gets $4.20");
    expect(d.ratio).toBeNull();
    expect(d.gap).toBeNull();
    expect(d.worth).toBeNull();
  });
});

describe("tokenPlainWords", () => {
  const ladder = (ratios: Array<number | null>, last: "ok" | "no-route" | "error" = "ok") =>
    [100, 1_000, 10_000, 100_000, 1_000_000].map((sizeUsd, i) => ({ sizeUsd, ratio: ratios[i], status: i === 4 ? last : ("ok" as const) }));

  it("gives the headroom bracket as 'at least $X (under $Y)' and the $1M rung (Bonk, 4 Dec)", () => {
    const s = tokenPlainWords({ target: 0.95, okUsd: 56_000, failUsd: 75_000, capped: false }, ladder([1, 1, 0.9957, 0.761, 0.106]), fmt);
    expect(s).toBe("The largest single sale that gets back 95% or more of its screen value is at least $56k (under $75k). A $1.0M sale keeps 10.6%.");
  });

  it("does not repeat the cap when even $1M passed", () => {
    const s = tokenPlainWords({ target: 0.95, okUsd: 1_000_000, failUsd: null, capped: true }, ladder([1, 1, 1, 0.999, 0.991]), fmt);
    expect(s).toBe("Even a single $1.0M sale gets back 95% or more of its screen value.");
  });

  it("says when even the smallest sale falls short", () => {
    const s = tokenPlainWords({ target: 0.95, okUsd: null, failUsd: 100, capped: false }, ladder([0.9, 0.5, 0.1, 0, 0], "no-route"), fmt);
    expect(s).toBe("Even a $100 sale gets back less than 95% of its screen value. Jupiter found no way to sell $1.0M in one go.");
  });

  it("drops the second sentence when the largest quote failed", () => {
    const s = tokenPlainWords({ target: 0.95, okUsd: 56_000, failUsd: 75_000, capped: false }, ladder([1, 1, 0.99, 0.7, null], "error"), fmt);
    expect(s).toBe("The largest single sale that gets back 95% or more of its screen value is at least $56k (under $75k).");
  });

  it("returns null when there is no headroom result to describe", () => {
    expect(tokenPlainWords({ target: 0.95, okUsd: null, failUsd: null, capped: false }, [], fmt)).toBeNull();
  });

  it("stays within the 2-sentence, 40-word budget", () => {
    const s = tokenPlainWords({ target: 0.95, okUsd: 56_000, failUsd: 75_000, capped: false }, ladder([1, 1, 0.9957, 0.761, 0.106]), fmt)!;
    expect(s.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(s.match(/\.(\s|$)/g)?.length).toBeLessThanOrEqual(2);
  });
});

function parseOk(s: string): string {
  const p = parseAmount(s);
  if (!p.ok) throw new Error(`parse failed: ${s}`);
  return p.decimal;
}
