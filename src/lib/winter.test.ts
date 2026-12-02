import { describe, expect, it } from "vitest";
import { betaFromSeries, clampBeta, priceAt, scenarioMove, winterTotals, type Candle, type PricePoint } from "./winter";

const H = 3600;
const start = 1_790_000_000 - (1_790_000_000 % (4 * H));

/** SOL hourly series with a deterministic wiggle, and token candles that move `beta`× SOL. */
function series(beta: number, n = 60) {
  const sol: PricePoint[] = [];
  for (let i = 0; i <= n * 4 + 4; i++) {
    const t = start + i * H;
    sol.push([t * 1000, 100 * Math.exp(0.02 * Math.sin(i / 3) + 0.01 * Math.cos(i / 7))]);
  }
  const candles: Candle[] = [];
  for (let i = 0; i < n; i++) {
    const open = start + i * 4 * H;
    const s = priceAt(sol, open + 4 * H)!;
    const close = Math.exp(beta * Math.log(s / 100)) * 0.5;
    candles.push([open, close, close, close, close, 1]);
  }
  return { sol, candles: candles.reverse() }; // API returns newest first
}

describe("betaFromSeries", () => {
  it("recovers a known beta", () => {
    const { sol, candles } = series(2.5);
    const { raw, samples } = betaFromSeries(candles, sol);
    expect(samples).toBeGreaterThanOrEqual(50);
    expect(raw!).toBeCloseTo(2.5, 6);
  });

  it("refuses to measure with too little history", () => {
    const { sol, candles } = series(1.5, 8);
    expect(betaFromSeries(candles, sol).raw).toBeNull();
  });

  it("skips gaps instead of bridging them", () => {
    const { sol, candles } = series(1, 40);
    const gappy = candles.filter((_, i) => i % 2 === 0); // every other candle: no adjacent pairs
    expect(betaFromSeries(gappy, sol).samples).toBe(0);
  });
});

describe("scenario", () => {
  it("clamps beta to [0, 3]", () => {
    expect(clampBeta(-0.4)).toBe(0);
    expect(clampBeta(7)).toBe(3);
    expect(clampBeta(1.2)).toBe(1.2);
  });

  it("never loses more than everything", () => {
    expect(scenarioMove(3, 0.5)).toBe(-1);
    expect(scenarioMove(1, 0.3)).toBeCloseTo(-0.3);
  });

  it("totals screen and exit value after the shock", () => {
    const t = winterTotals(
      [
        { marketValueUsd: 1_000, exitRatio: 1, beta: { value: 1, raw: 1, source: "sol", samples: 0, sourceId: null } },
        { marketValueUsd: 500, exitRatio: 1, beta: { value: 0, raw: null, source: "stablecoin", samples: 0, sourceId: null } },
        { marketValueUsd: 200, exitRatio: 0.5, beta: { value: 2, raw: 2, source: "measured", samples: 40, sourceId: "s1" } },
      ],
      0.3,
    );
    expect(t.screen).toBeCloseTo(700 + 500 + 80);
    expect(t.exit).toBeCloseTo(700 + 500 + 40);
  });
});
