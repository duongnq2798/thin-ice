import { describe, expect, it } from "vitest";
import { CARD_THEMES, cardTheme, contrast, pinnedCardPath, themeParam } from "./card-themes";

describe("card themes", () => {
  for (const t of Object.values(CARD_THEMES)) {
    describe(t.name, () => {
      it("keeps body and muted text readable on every surface", () => {
        for (const surface of [t.bg, t.surface, t.accentTile, t.mutedTile]) {
          expect(contrast(t.ink, surface)).toBeGreaterThanOrEqual(7);
          expect(contrast(t.muted, surface)).toBeGreaterThanOrEqual(4.5);
        }
      });
      it("keeps every ice-state colour readable on its own tile and the page", () => {
        for (const s of Object.values(t.states)) {
          expect(contrast(s.color, s.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(s.color, t.bg)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(t.muted, s.bg)).toBeGreaterThanOrEqual(4.5);
        }
      });
      it("keeps the accent readable on the page", () => {
        expect(contrast(t.accent, t.bg)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }

  it("falls back to snow for unknown ids and leaves the default out of URLs", () => {
    expect(cardTheme("neon").id).toBe("snow");
    expect(cardTheme(null).id).toBe("snow");
    expect(themeParam("snow")).toBe("");
    expect(themeParam("night")).toBe("theme=night");
  });
});

describe("pinnedCardPath", () => {
  // A Blink shows the card image next to text built from one report; the CDN keeps a card URL for up to 20 minutes,
  // so the image must be pinned to that report or the two can disagree.
  it("adds the report time so a fresh report never reuses an older cached card", () => {
    const a = pinnedCardPath("/api/card?mint=JUP", "2026-12-04T08:40:12.345Z");
    const b = pinnedCardPath("/api/card?mint=JUP", "2026-12-04T08:52:00.000Z");
    expect(a.startsWith("/api/card?mint=JUP&at=")).toBe(true);
    expect(a).not.toBe(b);
  });
  it("keeps the same URL for the same report, so the CDN can still cache it", () => {
    expect(pinnedCardPath("/api/card?address=X", "2026-12-04T08:40:12.345Z")).toBe(pinnedCardPath("/api/card?address=X", "2026-12-04T08:40:12.345Z"));
  });
  it("is URL-safe", () => {
    expect(pinnedCardPath("/api/card?address=X", "2026-12-04T08:40:12.345Z")).not.toMatch(/[:]/);
  });
});
