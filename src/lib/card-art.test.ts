import { describe, expect, it } from "vitest";
import { floeField, MAX_FLOES, thickness, type FloeInput } from "./card-art";

const f = (key: string, state: FloeInput["state"], ratio: number, weight: number): FloeInput => ({ key, state, ratio, weight });
const height = (pts: Array<[number, number]>) => Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));

describe("floeField", () => {
  it("draws thicker ice for a higher keep ratio", () => {
    expect(thickness(0.99, 1)).toBeGreaterThan(thickness(0.6, 1));
    expect(thickness(2, 1)).toBe(thickness(1, 1)); // clamped
    const [a] = floeField([f("A", "solid", 0.99, 100)]);
    const [b] = floeField([f("B", "thin", 0.6, 100)]);
    // Side face height = thickness (same slot, same width).
    expect(height(a.side)).toBeGreaterThan(height(b.side));
  });

  it("puts the largest position in front and keeps at most five", () => {
    const out = floeField([1, 2, 3, 4, 5, 6, 7].map((w) => f(`T${w}`, "solid", 1, w * 100)));
    expect(out).toHaveLength(MAX_FLOES);
    expect(out[0].key).toBe("T7");
    expect(out[0].scale).toBe(1);
  });

  it("gives each state its own drawing", () => {
    const [ow] = floeField([f("O", "open-water", 0, 1)]);
    expect(ow.top).toHaveLength(0);
    expect(ow.ripples).toHaveLength(3);
    const [cr] = floeField([f("C", "cracking", 0.2, 1)]);
    expect(cr.shards.length).toBeGreaterThan(0);
    expect(cr.crack).not.toBeNull();
    const [th] = floeField([f("T", "thin", 0.7, 1)]);
    expect(th.crack).not.toBeNull();
    expect(th.shards).toHaveLength(0);
    const [so] = floeField([f("S", "solid", 1, 1)]);
    expect(so.crack).toBeNull();
    const [un] = floeField([f("U", "unpriced", 0, 1)]);
    expect(un.dashed).not.toBeNull();
  });

  it("is deterministic", () => {
    const a = floeField([f("SOL", "solid", 0.999, 5000), f("BONK", "thin", 0.7, 800)]);
    const b = floeField([f("SOL", "solid", 0.999, 5000), f("BONK", "thin", 0.7, 800)]);
    expect(a).toEqual(b);
  });

  it("stays inside the art box", () => {
    const out = floeField([1, 2, 3, 4, 5].map((w) => f(`T${w}`, w % 2 ? "cracking" : "solid", 1, 10 ** w)));
    for (const g of out) {
      for (const [x, y] of [...g.top, ...g.side, ...g.reflection, ...g.shards.flatMap((s) => [...s.top, ...s.side])]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(600);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(630);
      }
    }
  });
});
