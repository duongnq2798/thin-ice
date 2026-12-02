import { describe, expect, it } from "vitest";
import { rawForUsd, searchHeadroom } from "./headroom";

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

describe("rawForUsd", () => {
  it("scales the raw balance proportionally", () => {
    expect(rawForUsd("1000000000", 100, 50)).toBe("500000000");
    expect(rawForUsd("1000000000", 100, 1_000)).toBe("10000000000");
    expect(rawForUsd("1000000000", 0, 10)).toBe("0");
  });
});
