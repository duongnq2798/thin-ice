import { describe, expect, it } from "vitest";
import { cardDay, cardDollars, homeCardModel, pickHomeExample, type HomeCardSlab } from "./home-card";
import type { IceState } from "./types";

const slab = (mint: string, state: IceState, ratio: number | null, outUsd: number | null, symbol = mint.toUpperCase()): HomeCardSlab => ({
  mint,
  symbol,
  state,
  ratio,
  outUsd,
});

const AT = "2026-12-04T14:05:31.000Z";

describe("pickHomeExample", () => {
  it("takes the first (most-trending) coin that keeps under 85%, not the scariest", () => {
    const slabs = [slab("a", "solid", 0.99, 9_900), slab("b", "thin", 0.61, 6_120), slab("c", "cracking", 0.2, 2_000)];
    expect(pickHomeExample(slabs)?.mint).toBe("b");
  });

  it("skips coins with no route (outUsd 0) and unpriced coins", () => {
    const slabs = [slab("a", "open-water", 0, 0), slab("b", "unpriced", null, null), slab("c", "cracking", 0.3, 3_000)];
    expect(pickHomeExample(slabs)?.mint).toBe("c");
  });

  it("returns null when every quoted coin is firm or solid", () => {
    expect(pickHomeExample([slab("a", "solid", 0.99, 9_900), slab("b", "firm", 0.9, 9_000)])).toBeNull();
  });
});

describe("cardDollars", () => {
  it("prints whole dollars with separators", () => {
    expect(cardDollars(10_000)).toBe("$10,000");
    expect(cardDollars(6_119.6)).toBe("$6,120");
  });
  it("keeps cents under $10 and never prints $0 for money that comes back", () => {
    expect(cardDollars(4.271)).toBe("$4.27");
    expect(cardDollars(0.004)).toBe("under $0.01");
  });
});

describe("cardDay", () => {
  it("dates the quote by its UTC day", () => {
    expect(cardDay(AT)).toBe("4 Dec 2026");
  });
  it("uses the UTC day, not the local one", () => {
    expect(cardDay("2026-12-04T23:30:00-05:00")).toBe("5 Dec 2026");
  });
  it("is null for a bad time", () => {
    expect(cardDay("not a date")).toBeNull();
  });
});

describe("homeCardModel", () => {
  it("is the concept card (no numbers) when the field failed to load", () => {
    expect(homeCardModel(null)).toEqual({ kind: "concept" });
  });

  it("is the concept card when nothing keeps under 85%", () => {
    expect(homeCardModel({ generatedAt: AT, saleUsd: 10_000, slabs: [slab("a", "solid", 0.99, 9_900)] })).toEqual({ kind: "concept" });
  });

  it("is the concept card when the field has no valid time", () => {
    expect(homeCardModel({ generatedAt: "", saleUsd: 10_000, slabs: [slab("b", "thin", 0.61, 6_120)] })).toEqual({ kind: "concept" });
  });

  it("prints the live sale and quote, dated", () => {
    const m = homeCardModel({ generatedAt: AT, saleUsd: 10_000, slabs: [slab("a", "solid", 0.99, 9_900), slab("b", "thin", 0.6119, 6_119.6, "BONK")] });
    expect(m).toEqual({
      kind: "live",
      symbol: "BONK",
      mint: "b",
      screenText: "$10,000",
      paysText: "$6,120",
      drawRatio: 0.6119,
      state: "thin",
      day: "4 Dec 2026",
    });
  });

  it("sanitises the untrusted symbol", () => {
    const m = homeCardModel({ generatedAt: AT, saleUsd: 10_000, slabs: [slab("b", "cracking", 0.3, 3_000, "‮EVIL\u0000COIN-WITH-A-VERY-LONG-NAME")] });
    expect(m.kind === "live" && m.symbol.length).toBeLessThanOrEqual(12);
    expect(m.kind === "live" && m.symbol).not.toMatch(/[‮\u0000]/);
  });
});
