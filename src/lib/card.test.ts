import { describe, expect, it } from "vitest";
import { BELOW_FIRM, belowFirmCount, cardHeadline, cardSafeText, plainWords, reportHeadline, walletShareText } from "./card";
import { MAX_QUOTED } from "./ice";
import type { Holding, IceState, Report } from "./types";
import { normalizeName } from "./nft-name";

describe("cardHeadline", () => {
  it("leads with positions below firm ice when there are any", () => {
    expect(cardHeadline(0.002, 5, 2)).toBe("2 of 5 positions are below firm ice.");
  });
  it("grades the haircut otherwise", () => {
    expect(cardHeadline(0.004, 3, 0)).toBe("This wallet's ice is solid.");
    expect(cardHeadline(0.03, 3, 0)).toBe("This wallet's ice is firm.");
    expect(cardHeadline(0.12, 3, 0)).toBe("12.0% of this wallet would be missing if sold all at once.");
  });
  it("handles an empty wallet", () => {
    expect(cardHeadline(0, 0, 0)).toBe("Nothing here to melt.");
  });
});

type H = Pick<Holding, "mint" | "symbol" | "state" | "marketValueUsd" | "exit" | "headroom">;
const holding = (symbol: string, state: IceState, marketValueUsd: number, outUsd: number | null, extra: Partial<H> = {}): H => ({
  mint: `${symbol}-mint`,
  symbol,
  state,
  marketValueUsd,
  exit: {
    fraction: 1,
    amountRaw: "1",
    outUsd,
    ratio: outUsd === null ? null : outUsd / marketValueUsd,
    priceImpactPct: null,
    route: [],
    status: outUsd === 0 ? "no-route" : "ok",
    sourceId: "q",
  },
  headroom: null,
  ...extra,
});
const reportOf = (holdings: H[], dust = 0, unpriced = 0): Pick<Report, "holdings" | "totals"> => {
  const marketUsd = holdings.reduce((s, h) => s + (h.marketValueUsd ?? 0), 0);
  const exitUsd = holdings.reduce((s, h) => s + (h.exit.outUsd ?? 0), 0);
  return {
    holdings: holdings as Holding[],
    totals: {
      marketUsd,
      exitUsd,
      haircutUsd: marketUsd - exitUsd,
      haircutPct: (marketUsd - exitUsd) / marketUsd,
      dustCount: dust,
      unpricedCount: unpriced,
    },
  };
};
const words = (segs: ReturnType<typeof plainWords>) => segs.map((s) => (typeof s === "string" ? s : s.symbol)).join("");

describe("belowFirmCount and reportHeadline", () => {
  it("counts exactly the states grouped under 'Below firm ice' on the chips", () => {
    const hs = [
      holding("JUP", "open-water", 1000, 1),
      holding("A", "cracking", 100, 20),
      holding("B", "thin", 100, 70),
      holding("C", "firm", 100, 90),
      holding("D", "solid", 100, 99),
      holding("E", "unpriced", 100, null),
    ];
    expect(belowFirmCount(hs)).toBe(3);
    expect(BELOW_FIRM.map((s) => s)).toEqual(["cracking", "open-water", "thin"]);
    const h = reportHeadline(reportOf(hs));
    expect(h.title).toBe("3 of 6 positions are below firm ice.");
    expect(h.sub).toBe("Sold all at once, each of them would get back less than 85% of its screen value.");
    expect(`${h.title} ${h.sub}`).not.toMatch(/\blos[et]\b/i);
  });

  it("uses the singular for one position", () => {
    const h = reportHeadline(reportOf([holding("JUP", "open-water", 1000, 1), holding("SOL", "solid", 100, 99)]));
    expect(h.title).toBe("1 of 2 positions is below firm ice.");
    expect(h.sub).toBe("Sold all at once, it would get back less than 85% of its screen value.");
  });

  it("handles solid and empty wallets", () => {
    expect(reportHeadline(reportOf([holding("SOL", "solid", 100, 99)])).sub).toBeNull();
    expect(reportHeadline({ holdings: [], totals: reportOf([holding("X", "solid", 1, 1)]).totals }).title).toBe("Nothing here to melt.");
  });
});

describe("plainWords", () => {
  it("explains the Jupiter-wallet gap in at most two sentences and 40 words", () => {
    const jup = holding("JUP", "open-water", 396_744_243, 25_462, {
      headroom: { target: 0.95, okUsd: 344_000, failUsd: 500_000, capped: false, probes: [], sourceId: "h" },
    });
    const r = reportOf([jup, holding("SOL", "solid", 291.65, 291.07), holding("Meow", "open-water", 85.89, 0)], 50, 12);
    const text = words(plainWords(r));
    expect(text).toBe(
      "Selling each of the 3 coins shown below all at once would get $25,753 in live sell quotes, against $396,744,621 on screen. " +
        "Almost all of the gap is JUP: at least $344k of it sells in one go keeping 95%+.",
    );
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(text.match(/\.(\s|$)/g)?.length).toBeLessThanOrEqual(2);
    expect(text).not.toMatch(/\b(should|sell now|buy)\b/i);
  });

  it("keeps the symbol as a separate segment so the page can sanitize it", () => {
    const r = reportOf([holding("JUP", "open-water", 1000, 1)]);
    expect(plainWords(r).some((s) => typeof s !== "string" && s.symbol === "JUP")).toBe(true);
  });

  it("names the quoted cap instead of 'each coin' when the wallet was truncated", () => {
    const hs = Array.from({ length: MAX_QUOTED }, (_, i) => holding(`T${i}`, "thin", 100, 60));
    expect(words(plainWords(reportOf(hs)))).toContain("Selling each of its 25 largest coins all at once");
  });

  it("says when the biggest gap has no sell quote at all", () => {
    const r = reportOf([holding("UCF", "open-water", 80.91, 0), holding("SOL", "solid", 50, 49.9)]);
    expect(words(plainWords(r))).toContain("Almost all of the gap is UCF, which got no sell quote at all.");
  });

  it("uses one plain sentence for a wallet with nothing below firm ice", () => {
    const r = reportOf([holding("SOL", "solid", 1000, 998), holding("USDC", "solid", 500, 500)]);
    expect(words(plainWords(r))).toBe(
      "Each of the 2 coins shown below could be sold all at once for about what the screen says: $1,498 in live sell quotes against $1,500 on screen.",
    );
  });

  it("says nothing for an empty wallet", () => {
    expect(plainWords({ holdings: [], totals: reportOf([holding("X", "solid", 1, 1)]).totals })).toEqual([]);
  });
});

/** A position whose Jupiter quote failed: shown as "Not measured", counted as $0 exit. */
const failedQuote = (symbol: string, marketValueUsd: number): H => {
  const h = holding(symbol, "unpriced", marketValueUsd, null);
  return { ...h, exit: { ...h.exit, outUsd: null, ratio: null, status: "error" } };
};

describe("wallets with nothing below firm ice", () => {
  it("never calls a wallet solid when a sell quote failed", () => {
    const r = reportOf([failedQuote("SOL", 10_000), holding("USDC", "solid", 50, 50)]);
    const h = reportHeadline(r);
    expect(h.title).toBe("No measured position is below firm ice.");
    expect(h.sub).toBe("1 of 2 sell quotes failed, so it counts as $0 in the totals below.");
    const text = words(plainWords(r));
    expect(text).not.toMatch(/about what the screen says/);
    expect(text).toBe(
      "Selling each of the 2 coins shown below all at once would get $50.00 in live sell quotes, against $10,050 on screen. " +
        "Almost all of the gap is SOL, whose sell quote failed (counted as $0).",
    );
    expect(walletShareText(r)).not.toMatch(/solid/i);
  });

  it("does not say 'about what the screen says' for Firm positions", () => {
    const r = reportOf([holding("A", "firm", 15_000, 12_900), holding("B", "firm", 15_000, 12_900)]);
    const h = reportHeadline(r);
    expect(h.title).toBe("No position is below firm ice.");
    expect(h.sub).toBe("Sold all at once, each would get back at least 85% of its screen value.");
    expect(words(plainWords(r))).not.toMatch(/about what the screen says/);
    expect(words(plainWords(r))).toContain("would get $25,800 in live sell quotes, against $30,000 on screen.");
    expect(walletShareText(r)).toBe("How thick is this wallet's ice? No position is below firm ice.");
  });

  it("keeps the solid wording only when every position is Solid", () => {
    const r = reportOf([holding("SOL", "solid", 1000, 998), holding("USDC", "solid", 500, 500)]);
    expect(reportHeadline(r).title).toBe("Solid ground. No position is below firm ice.");
    expect(walletShareText(r)).toBe("How thick is this wallet's ice? Solid: each position could be sold all at once for about what the screen says.");
  });

  it("does not blame the gap on a market when the biggest gap is a failed quote", () => {
    const r = reportOf([failedQuote("SOL", 10_000), holding("BONK", "thin", 1000, 600)]);
    expect(words(plainWords(r))).toContain("Almost all of the gap is SOL, whose sell quote failed (counted as $0).");
  });
});

describe("cardHeadline rounding", () => {
  it("uses the page's missing rule, never 100% while money comes back", () => {
    expect(cardHeadline(0.999935, 11, 0)).toBe("99.99% of this wallet would be missing if sold all at once.");
  });
});

describe("cardSafeText", () => {
  it("strips bidi overrides, emoji and control characters", () => {
    expect(cardSafeText("‮BONK\u0007")).toBe("BONK");
    expect(cardSafeText("🚀MOON")).toBe("MOON");
  });
  it("truncates long symbols and never returns empty", () => {
    expect(cardSafeText("SUPERLONGSYMBOL", 8)).toBe("SUPERLO…");
    expect(cardSafeText("🚀")).toBe("?");
  });
});

describe("normalizeName", () => {
  it("matches collection names across punctuation and case", () => {
    expect(normalizeName("Mad Lads")).toBe(normalizeName("mad-lads"));
    expect(normalizeName("Claynosaurz: The Call of Saga")).not.toBe(normalizeName("Claynosaurz"));
  });
});
