import { describe, expect, it } from "vitest";
import { amountCompact, keepText, missingText, signedUsd } from "./format";

describe("keepText", () => {
  it("says 100% only from 99.95% up", () => {
    expect(keepText(0.9995)).toBe("100%");
    expect(keepText(1)).toBe("100%");
    expect(keepText(1.004)).toBe("100%");
    // Bonk $10k on 4 Dec: $9,957 for $10,000 must read 99.6%, never 100%.
    expect(keepText(0.9957)).toBe("99.6%");
    expect(keepText(0.99949)).toBe("99.9%");
  });

  it("shows one decimal otherwise", () => {
    expect(keepText(0.471)).toBe("47.1%");
    expect(keepText(0.815)).toBe("81.5%");
    expect(keepText(0.05)).toBe("5.0%");
  });

  it("never prints 0.0% when some money comes back", () => {
    // JUP on 4 Dec: $25,462 for $396,744,243.
    expect(keepText(25_462 / 396_744_243)).toBe("under 0.1%");
    expect(keepText(0.001)).toBe("0.1%");
    expect(keepText(0)).toBe("0%");
  });

  it("names the premium when a quote pays more than the screen price", () => {
    // AISM on 4 Dec: $4.17 against $3.91 on screen.
    expect(keepText(4.17 / 3.91)).toBe("100% (+6.6% above screen price)");
  });

  it("handles missing ratios", () => {
    expect(keepText(null)).toBe("n/a");
    expect(keepText(undefined)).toBe("n/a");
    expect(keepText(Number.NaN)).toBe("n/a");
  });
});

describe("missingText", () => {
  it("never reads 100% while any money comes back", () => {
    // Jupiter wallet on 4 Dec: $25,766 of $396,744,727 comes back, 99.9935% missing.
    expect(missingText((396_744_727 - 25_766) / 396_744_727)).toBe("99.99%");
    expect(missingText(0.9996)).toBe("99.96%");
    expect(missingText(0.99999999)).toBe("99.999999%");
  });

  it("uses one decimal when that is already under 100", () => {
    // Binance 3 on 4 Dec.
    expect(missingText(0.981)).toBe("98.1%");
    expect(missingText(0.25)).toBe("25.0%");
  });

  it("says 100% only when nothing comes back, and 0% only when nothing is missing", () => {
    expect(missingText(1)).toBe("100%");
    expect(missingText(0)).toBe("0%");
    expect(missingText(0.0004)).toBe("under 0.1%");
  });

  it("handles missing input", () => {
    expect(missingText(null)).toBe("n/a");
  });
});

describe("amountCompact", () => {
  it("shortens big token amounts for a one-line label", () => {
    expect(amountCompact(9_300_003)).toBe("9.3M");
    expect(amountCompact(1_700_000_000)).toBe("1.7B");
    expect(amountCompact(4_054_317)).toBe("4.05M");
    expect(amountCompact(122_400_000)).toBe("122M");
  });

  it("rolls over to the next unit instead of printing 1000M or 5000B", () => {
    expect(amountCompact(999_600_000)).toBe("1B");
    expect(amountCompact(999_999.7)).toBe("1M");
    expect(amountCompact(5e12)).toBe("5T");
    expect(amountCompact(2.5e15)).toBe("2.5Q");
  });

  it("keeps smaller amounts whole", () => {
    expect(amountCompact(880_149.1)).toBe("880,149");
    expect(amountCompact(600)).toBe("600");
    expect(amountCompact(1.5)).toBe("1.5");
  });
});

describe("signedUsd", () => {
  it("spells the sign out", () => {
    expect(signedUsd(1200)).toBe("+$1,200");
    expect(signedUsd(-45.1)).toBe("−$45.10");
    expect(signedUsd(0)).toBe("$0");
    expect(signedUsd(null)).toBe("n/a");
    expect(signedUsd(-25_000, { compact: true })).toBe("−$25k");
  });
});
