import { describe, expect, it } from "vitest";
import { classifyIce, deriveFlags, dollarsAtRisk, ICE_COPY, ICE_THRESHOLDS } from "./ice";

describe("classifyIce", () => {
  it("maps exit ratios to states at the documented thresholds", () => {
    expect(classifyIce(1.004, true, true)).toBe("solid");
    expect(classifyIce(ICE_THRESHOLDS.solid, true, true)).toBe("solid");
    expect(classifyIce(0.969, true, true)).toBe("firm");
    expect(classifyIce(ICE_THRESHOLDS.firm, true, true)).toBe("firm");
    expect(classifyIce(0.84, true, true)).toBe("thin");
    expect(classifyIce(0.5, true, true)).toBe("thin");
    expect(classifyIce(0.49, true, true)).toBe("cracking");
    expect(classifyIce(0.05, true, true)).toBe("cracking");
    expect(classifyIce(0.049, true, true)).toBe("open-water");
  });

  it("treats a missing route as open water regardless of ratio", () => {
    expect(classifyIce(null, false, true)).toBe("open-water");
    expect(classifyIce(0.99, false, true)).toBe("open-water");
  });

  it("refuses to guess when there is no market price", () => {
    expect(classifyIce(null, true, false)).toBe("unpriced");
    expect(classifyIce(Number.NaN, true, true)).toBe("unpriced");
  });
});

describe("ICE_COPY", () => {
  it("describes open water as the size of the sale, not the coin or its buyers", () => {
    const plain = ICE_COPY["open-water"].plain;
    expect(plain).toBe("One sale of all of it would get back less than 5% of the screen value.");
    expect(plain).not.toMatch(/nobody|buyer/i);
  });
});

describe("dollarsAtRisk", () => {
  it("is market value minus exit value, never negative", () => {
    expect(dollarsAtRisk({ marketValueUsd: 1000, exit: { outUsd: 700 } as never })).toBe(300);
    expect(dollarsAtRisk({ marketValueUsd: 1000, exit: { outUsd: 1010 } as never })).toBe(0);
    expect(dollarsAtRisk({ marketValueUsd: null, exit: { outUsd: 5 } as never })).toBe(0);
    expect(dollarsAtRisk({ marketValueUsd: 50, exit: { outUsd: null } as never })).toBe(50);
  });
});

const base = {
  liquidityUsd: 5_000_000,
  marketValueUsd: 100,
  topPoolCreatedAt: "2024-01-01T00:00:00Z",
  mintAuthority: false,
  freezeAuthority: false,
  top10Pct: 20,
  gtScore: 80,
  devHoldingPct: 0,
  now: new Date("2026-12-02T00:00:00Z"),
  infoSourceId: "s1",
  marketSourceId: "s2",
};

describe("deriveFlags", () => {
  it("returns nothing for a healthy, deep token", () => {
    expect(deriveFlags(base)).toEqual([]);
  });

  it("flags live mint and freeze authority as danger, citing the token-info source", () => {
    const f = deriveFlags({ ...base, mintAuthority: true, freezeAuthority: true });
    expect(f.map((x) => x.id)).toEqual(["mint-authority", "freeze-authority"]);
    expect(f.every((x) => x.severity === "danger" && x.sourceId === "s1")).toBe(true);
  });

  it("downgrades issuer powers to info for known stablecoins", () => {
    const f = deriveFlags({ ...base, isStablecoin: true, mintAuthority: true, freezeAuthority: true });
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ id: "issuer-controls", severity: "info" });
  });

  it("flags a position that is large relative to total liquidity", () => {
    const f = deriveFlags({ ...base, liquidityUsd: 20_000, marketValueUsd: 5_000 });
    const pos = f.find((x) => x.id === "position-vs-liquidity");
    expect(pos?.severity).toBe("danger");
    expect(pos?.title).toContain("25%");
    expect(f.find((x) => x.id === "liquidity-low")).toBeDefined();
  });

  it("says how many times over its pools a holding is, in plain words", () => {
    // JUP on 4 Dec: a holding worth 12227% of its pools' total.
    const big = deriveFlags({ ...base, liquidityUsd: 3_244_771, marketValueUsd: 396_744_243 }).find((x) => x.id === "position-vs-liquidity");
    expect(big?.title).toBe("This holding is worth about 122× everything in its trading pools (both sides)");
    const mid = deriveFlags({ ...base, liquidityUsd: 1_000_000, marketValueUsd: 3_400_000 }).find((x) => x.id === "position-vs-liquidity");
    expect(mid?.title).toBe("This holding is worth about 3.4× everything in its trading pools (both sides)");
    // KMNO-like: under 2× stays a percentage.
    const small = deriveFlags({ ...base, liquidityUsd: 1_000_000, marketValueUsd: 630_000 }).find((x) => x.id === "position-vs-liquidity");
    expect(small?.title).toBe("This holding is worth 63% of everything in its trading pools (both sides)");
    expect(small?.title).not.toContain("Your");
  });

  it("words issuer powers and GT Score for someone else's wallet", () => {
    const f = deriveFlags({ ...base, mintAuthority: true, freezeAuthority: true, gtScore: 23 });
    expect(f.find((x) => x.id === "mint-authority")?.title).toBe("The issuer can still create more of this coin");
    expect(f.find((x) => x.id === "freeze-authority")?.title).toBe("The issuer can freeze holders' coins");
    expect(f.find((x) => x.id === "gt-score")?.title).toBe("Low GT Score, GeckoTerminal's trust score (23/100)");
    expect(f.map((x) => `${x.title} ${x.detail}`).join(" ")).not.toMatch(/\byour\b/i);
  });

  it("flags new pools and sorts danger before warnings", () => {
    const f = deriveFlags({
      ...base,
      topPoolCreatedAt: "2026-11-30T00:00:00Z",
      liquidityUsd: 3_000,
      marketValueUsd: 1,
    });
    expect(f[0].severity).toBe("danger");
    expect(f.map((x) => x.id)).toContain("new-pool");
    expect(f.find((x) => x.id === "new-pool")?.title).toBe("Its main pool is 2 days old");
  });

  it("emits no info-derived flags when token info is unavailable", () => {
    const f = deriveFlags({ ...base, infoSourceId: null, mintAuthority: true, top10Pct: 90 });
    expect(f).toEqual([]);
  });
});
