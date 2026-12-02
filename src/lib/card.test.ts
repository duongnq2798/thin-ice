import { describe, expect, it } from "vitest";
import { cardHeadline, cardSafeText } from "./card";
import { normalizeName } from "./nft-name";

describe("cardHeadline", () => {
  it("leads with thin positions when there are any", () => {
    expect(cardHeadline(0.002, 5, 2)).toBe("2 of 5 positions are on thin ice.");
  });
  it("grades the haircut otherwise", () => {
    expect(cardHeadline(0.004, 3, 0)).toBe("This wallet's ice is solid.");
    expect(cardHeadline(0.03, 3, 0)).toBe("This wallet's ice is firm.");
    expect(cardHeadline(0.12, 3, 0)).toBe("12% of this wallet is thin ice.");
  });
  it("handles an empty wallet", () => {
    expect(cardHeadline(0, 0, 0)).toBe("Nothing here to melt.");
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
