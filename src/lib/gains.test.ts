import { describe, expect, it } from "vitest";
import { gainStory, gainTotals, holdingGain, parsePnlStats, type GainTotals, type PnlStat } from "./gains";

describe("gainStory", () => {
  const t = (paperUsd: number, afterSaleUsd: number, positions = 2): GainTotals => ({
    positions,
    costUsd: 0,
    screenUsd: 0,
    paperUsd,
    exitUsd: 0,
    afterSaleUsd,
    unquoted: 0,
  });
  const d = (n: number) => `$${n}`;
  it("says when selling turns a gain into a loss", () => {
    expect(gainStory(t(300, -50), d)).toBe(
      "On screen these 2 coins are up $300. Sold all at once now, you'd be down $50: the whole gain, and more, is on thin ice.",
    );
  });
  it("says how much of the gain survives a sale", () => {
    expect(gainStory(t(300, 225, 1), d)).toBe("On screen this coin is up $300. Sold all at once now, you'd be up $225: you keep 75% of the gain.");
  });
  it("never claims more than 100% kept", () => {
    expect(gainStory(t(100, 104), d)).toContain("you keep 100% of the gain");
  });
  it("handles a loss on screen", () => {
    expect(gainStory(t(-40, -90), d)).toBe("On screen these 2 coins are down $40. Sold all at once now, you'd be down $90.");
  });
});

const stat = (over: Partial<PnlStat> = {}): PnlStat => ({
  mint: "MINT",
  realizedUsd: 0,
  avgBuyUsd: 2,
  buyCount: 3,
  boughtAmount: 1_000,
  ...over,
});

describe("holdingGain", () => {
  it("prices what the wallet holds now at its average swap buy price", () => {
    // 100 tokens bought at $2 avg, worth $5 each on screen, a sale of all of them quoted at $420.
    const g = holdingGain({ amount: 100, marketValueUsd: 500, exitOutUsd: 420, stablecoin: false }, stat(), "s9");
    expect(g.status).toBe("ok");
    if (g.status !== "ok") return;
    expect(g.costUsd).toBe(200);
    expect(g.paperUsd).toBe(300); // 500 − 200
    expect(g.afterSaleUsd).toBe(220); // 420 − 200
    expect(g.sourceId).toBe("s9");
  });

  it("turns a paper gain into a loss when the sale pays less than the cost", () => {
    const g = holdingGain({ amount: 100, marketValueUsd: 500, exitOutUsd: 150, stablecoin: false }, stat(), "s1");
    expect(g.status === "ok" && g.paperUsd).toBe(300);
    expect(g.status === "ok" && g.afterSaleUsd).toBe(-50);
  });

  it("has no after-sale figure when there is no sell quote", () => {
    const g = holdingGain({ amount: 100, marketValueUsd: 500, exitOutUsd: null, stablecoin: false }, stat(), "s1");
    expect(g.status === "ok" && g.afterSaleUsd).toBeNull();
  });

  it("skips stablecoins, wallets with no recorded buys, and balances mostly received by transfer", () => {
    const base = { amount: 100, marketValueUsd: 500, exitOutUsd: 420 };
    expect(holdingGain({ ...base, stablecoin: true }, stat(), "s1").status).toBe("stablecoin");
    expect(holdingGain({ ...base, stablecoin: false }, undefined, "s1").status).toBe("no-buys");
    expect(holdingGain({ ...base, stablecoin: false }, stat({ buyCount: 0 }), "s1").status).toBe("no-buys");
    expect(holdingGain({ ...base, stablecoin: false }, stat({ avgBuyUsd: 0 }), "s1").status).toBe("no-buys");
    // Holds 100 but swaps only ever bought 40: most of it arrived some other way, cost unknown.
    expect(holdingGain({ ...base, stablecoin: false }, stat({ boughtAmount: 40 }), "s1").status).toBe("not-bought-here");
  });

  it("needs a screen value", () => {
    expect(holdingGain({ amount: 100, marketValueUsd: null, exitOutUsd: 420, stablecoin: false }, stat(), "s1").status).toBe("no-buys");
  });
});

describe("gainTotals", () => {
  it("adds only positions with a cost, and the after-sale sum only where every one has a quote", () => {
    const a = holdingGain({ amount: 100, marketValueUsd: 500, exitOutUsd: 420, stablecoin: false }, stat(), "s1");
    const b = holdingGain({ amount: 10, marketValueUsd: 10, exitOutUsd: 2, stablecoin: false }, stat({ avgBuyUsd: 3 }), "s1");
    const skipped = holdingGain({ amount: 1, marketValueUsd: 1, exitOutUsd: 1, stablecoin: true }, stat(), "s1");
    const t = gainTotals([a, b, skipped]);
    expect(t.positions).toBe(2);
    expect(t.costUsd).toBe(230);
    expect(t.screenUsd).toBe(510);
    expect(t.paperUsd).toBe(280); // 300 + (10 − 30)
    expect(t.exitUsd).toBe(422);
    expect(t.afterSaleUsd).toBe(192); // 422 − 230
    expect(t.unquoted).toBe(0);
  });

  it("counts positions without a sell quote at $0 and says how many", () => {
    const a = holdingGain({ amount: 100, marketValueUsd: 500, exitOutUsd: null, stablecoin: false }, stat(), "s1");
    const t = gainTotals([a]);
    expect(t.unquoted).toBe(1);
    expect(t.exitUsd).toBe(0);
    expect(t.afterSaleUsd).toBe(-200);
  });

  it("is empty when nothing has a cost", () => {
    const t = gainTotals([holdingGain({ amount: 1, marketValueUsd: 1, exitOutUsd: 1, stablecoin: true }, undefined, "s1")]);
    expect(t.positions).toBe(0);
  });
});

describe("parsePnlStats", () => {
  it("reads CoinGecko's string numbers and keeps Solana rows only", () => {
    const { stats, realizedUsd, tokens } = parsePnlStats({
      data: {
        attributes: {
          total_realized_pnl_usd: "4052174.88",
          total_tokens: 2,
          token_stats: [
            {
              network: "solana",
              address: "So11111111111111111111111111111111111111112",
              realized_pnl_usd: "12.5",
              unrealized_pnl_usd: "-828122.99",
              average_buy_price_usd: "93.274",
              total_buy_count: 7,
              total_buy_token_amount: "24500.5",
            },
            { network: "eth", address: "0xabc", realized_pnl_usd: "1", average_buy_price_usd: "1", total_buy_count: 1, total_buy_token_amount: "1" },
            { network: "solana", address: "BAD", realized_pnl_usd: "x", average_buy_price_usd: null, total_buy_count: 0, total_buy_token_amount: null },
          ],
        },
      },
    });
    expect(realizedUsd).toBeCloseTo(4052174.88);
    expect(tokens).toBe(2);
    expect(stats.size).toBe(2);
    const sol = stats.get("So11111111111111111111111111111111111111112")!;
    expect(sol.avgBuyUsd).toBeCloseTo(93.274);
    expect(sol.boughtAmount).toBeCloseTo(24500.5);
    expect(sol.buyCount).toBe(7);
    const bad = stats.get("BAD")!;
    expect(bad.avgBuyUsd).toBeNull();
    expect(bad.realizedUsd).toBeNull();
  });

  it("survives a missing body", () => {
    expect(parsePnlStats({}).stats.size).toBe(0);
    expect(parsePnlStats(null).realizedUsd).toBeNull();
  });
});
