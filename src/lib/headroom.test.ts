import { describe, expect, it } from "vitest";
import { rawForUsd, searchHeadroom, smallerSaleBeatsWhole } from "./headroom";

/** A fake market: keeps 100% at $0, losing 1% per `k` dollars sold (linear impact). */
const linear = (k: number) => async (size: number) => Math.max(0, 1 - size / k / 100);

describe("searchHeadroom", () => {
  it("brackets the 95% size from above the position", async () => {
    // 5% loss at $50k. Position $2k keeps 99.96%.
    const quote = linear(10_000);
    const r = await searchHeadroom([{ sizeUsd: 2_000, ratio: await quote(2_000) }], quote, { budget: 6 });
    expect(r.capped).toBe(false);
    expect(r.okUsd).not.toBeNull();
    expect(r.failUsd).not.toBeNull();
    expect(r.okUsd!).toBeLessThanOrEqual(50_000);
    expect(r.failUsd!).toBeGreaterThan(50_000);
    // Every reported bound is a size we actually quoted.
    const sizes = r.probes.map((p) => p.sizeUsd);
    expect(sizes).toContain(r.okUsd);
    expect(sizes).toContain(r.failUsd);
  });

  it("says 'more than the cap' when even the cap keeps 95%", async () => {
    const quote = async () => 0.999;
    const r = await searchHeadroom([{ sizeUsd: 5_000, ratio: 0.999 }], quote, { capUsd: 1_000_000 });
    expect(r.capped).toBe(true);
    expect(r.okUsd).toBe(1_000_000);
    expect(r.failUsd).toBeNull();
  });

  it("spends no quotes when the position itself already passes beyond the cap", async () => {
    let calls = 0;
    const r = await searchHeadroom([{ sizeUsd: 2_000_000, ratio: 0.99 }], async () => (calls++, 0.99), { capUsd: 1_000_000 });
    expect(calls).toBe(0);
    expect(r.capped).toBe(true);
    expect(r.okUsd).toBe(2_000_000);
  });

  it("searches below the position when the full sale loses more than 5%", async () => {
    const quote = linear(100); // 5% loss at $500
    const r = await searchHeadroom(
      [
        { sizeUsd: 2_000, ratio: await quote(2_000) },
        { sizeUsd: 200, ratio: await quote(200) },
      ],
      quote,
    );
    expect(r.okUsd!).toBeGreaterThanOrEqual(200);
    expect(r.okUsd!).toBeLessThanOrEqual(500);
    expect(r.failUsd!).toBeGreaterThan(500);
    expect(r.failUsd!).toBeLessThanOrEqual(2_000);
  });

  it("reports no headroom when even the floor loses more than 5%", async () => {
    const quote = async () => 0.8; // market price and executable price disagree
    const r = await searchHeadroom([{ sizeUsd: 300, ratio: 0.8 }], quote, { floorUsd: 10 });
    expect(r.okUsd).toBeNull();
    expect(r.failUsd).toBe(10);
  });

  it("trusts a failure over a noisy pass above it", async () => {
    const r = await searchHeadroom(
      [
        { sizeUsd: 1_000, ratio: 0.9 },
        { sizeUsd: 5_000, ratio: 0.96 },
        { sizeUsd: 100, ratio: 0.99 },
      ],
      async () => null,
      { budget: 0 },
    );
    expect(r.failUsd).toBe(1_000);
    expect(r.okUsd).toBe(100);
  });

  it("never spends more quotes than its budget", async () => {
    let calls = 0;
    await searchHeadroom([{ sizeUsd: 1_000, ratio: 0.99 }], async (s) => (calls++, linear(1_000)(s)), { budget: 3 });
    expect(calls).toBe(3);
  });
});

describe("smallerSaleBeatsWhole", () => {
  it("finds the smaller quoted sale that paid more than the whole amount (JUP shape)", () => {
    // Whole: $396.7M on screen, quoted $25,462. Smaller probes from the 10% quote and the headroom search.
    const position = 396_744_243;
    const probes = [
      { sizeUsd: 10, ratio: 0.999 },
      { sizeUsd: 344_000, ratio: 0.951 },
      { sizeUsd: 500_000, ratio: 0.62 },
      { sizeUsd: 39_674_424, ratio: 0.0007 },
      { sizeUsd: position, ratio: 25_462 / position },
    ];
    const r = smallerSaleBeatsWhole(probes, position, { ratio: 25_462 / position, outUsd: 25_462 });
    // $344k × 0.951 = $327,144 beats $500k × 0.62 = $310,000 and $39.7M × 0.0007 = $27,772.
    expect(r).not.toBeNull();
    expect(r!.sizeUsd).toBe(344_000);
    expect(r!.outUsd).toBeCloseTo(327_144, 0);
  });

  it("stays quiet when the whole sale already keeps 95% (SOL shape: passes, hits the cap)", () => {
    const position = 291.65;
    const probes = [
      { sizeUsd: position, ratio: 0.998 },
      { sizeUsd: 2_916.5, ratio: 0.997 },
      { sizeUsd: 1_000_000, ratio: 0.951 },
    ];
    expect(smallerSaleBeatsWhole(probes, position, { ratio: 0.998, outUsd: 291.07 })).toBeNull();
  });

  it("ignores probes at or above the position even when the whole sale falls short", () => {
    const position = 1_000;
    const probes = [
      { sizeUsd: 100, ratio: 0.93 },
      { sizeUsd: position, ratio: 0.9 },
      { sizeUsd: 10_000, ratio: 0.5 },
    ];
    // $100 × 0.93 = $93 is far below the $900 the whole amount gets.
    expect(smallerSaleBeatsWhole(probes, position, { ratio: 0.9, outUsd: 900 })).toBeNull();
  });

  it("stays quiet when a quote pays more than the screen price (AISM shape)", () => {
    const position = 3.91;
    const probes = [
      { sizeUsd: 0.391, ratio: 1.07 },
      { sizeUsd: position, ratio: 4.17 / 3.91 },
      { sizeUsd: 39.1, ratio: 1.01 },
    ];
    expect(smallerSaleBeatsWhole(probes, position, { ratio: 4.17 / 3.91, outUsd: 4.17 })).toBeNull();
  });

  it("needs more than a 5% edge, and skips failed quotes", () => {
    const position = 100_000;
    const probes = [
      { sizeUsd: 10_000, ratio: null },
      { sizeUsd: 20_000, ratio: 0.52 }, // pays $10,400: only 4% above the whole
      { sizeUsd: position, ratio: 0.1 },
    ];
    expect(smallerSaleBeatsWhole(probes, position, { ratio: 0.1, outUsd: 10_000 })).toBeNull();
    expect(smallerSaleBeatsWhole([{ sizeUsd: 20_000, ratio: 0.6 }], position, { ratio: 0.1, outUsd: 10_000 })).toEqual({
      sizeUsd: 20_000,
      outUsd: 12_000,
    });
  });

  it("stays quiet without a whole-amount quote", () => {
    expect(smallerSaleBeatsWhole([{ sizeUsd: 10, ratio: 0.99 }], 100, { ratio: null, outUsd: null })).toBeNull();
  });
});

describe("rawForUsd", () => {
  it("scales the raw balance proportionally", () => {
    expect(rawForUsd("1000000000", 100, 50)).toBe("500000000");
    expect(rawForUsd("1000000000", 100, 1_000)).toBe("10000000000");
    expect(rawForUsd("1000000000", 0, 10)).toBe("0");
  });

  it("quotes a $10 probe as $10 even for a $396.7M holding (JUP shape)", () => {
    const balanceRaw = "1700000000000000"; // 1.7B JUP, 6 decimals
    const value = 396_744_243;
    const raw = rawForUsd(balanceRaw, value, 10);
    const quotedUsd = (Number(raw) / Number(balanceRaw)) * value;
    expect(quotedUsd).toBeGreaterThan(9.99);
    expect(quotedUsd).toBeLessThan(10.01);
  });
});
