import { describe, expect, it } from "vitest";
import { fieldHeadline } from "./field-headline";
import type { IceState } from "./types";

const slab = (state: IceState, outUsd: number | null = 9_900) => ({ state, outUsd });

describe("fieldHeadline", () => {
  it("counts the coins that would lose more than 15%", () => {
    expect(fieldHeadline([slab("thin"), slab("cracking"), slab("solid"), slab("firm")], "$10k")).toBe(
      "Right now, 2 of the top 4 coins trending on CoinGecko would lose more than 15% on a single $10k sale; 1 would lose more than half.",
    );
  });

  it("says 15% or less (the firm cut-off is >= 85% kept)", () => {
    expect(fieldHeadline([slab("solid"), slab("firm")], "$10k")).toBe(
      "Right now, each of the top 2 coins trending on CoinGecko would lose 15% or less on a single $10k sale.",
    );
  });

  it("is never vacuously reassuring when no coin got a quote", () => {
    const text = fieldHeadline([...Array(5)].map(() => slab("unpriced", null)).concat([slab("open-water", 0)]), "$10k");
    expect(text).toBe(
      "Right now, none of the top 6 coins trending on CoinGecko got a sell quote for a single $10k sale; 1 had no sell route at all; 5 couldn't be checked right now.",
    );
    expect(text).not.toMatch(/less than|or less/);
  });

  it("speaks only for the coins quoted when some could not be checked", () => {
    expect(fieldHeadline([slab("solid"), slab("unpriced", null)], "$10k")).toBe(
      "Right now, every coin quoted among the top 2 trending on CoinGecko would lose 15% or less on a single $10k sale; 1 couldn't be checked right now.",
    );
  });
});
