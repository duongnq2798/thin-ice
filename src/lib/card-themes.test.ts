import { describe, expect, it } from "vitest";
import { CARD_THEMES, cardTheme, contrast, themeParam } from "./card-themes";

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
