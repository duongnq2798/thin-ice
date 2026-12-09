import type { IceState } from "./types";

/**
 * Share-card themes. A fixed, tested set instead of free colour pickers: every theme keeps text readable
 * (contrast-tested in card-themes.test.ts) and keeps the ice-state colours meaning the same thing.
 */
export const CARD_THEME_IDS = ["snow", "night", "aurora", "ember"] as const;
export type CardThemeId = (typeof CARD_THEME_IDS)[number];

export interface CardTheme {
  id: CardThemeId;
  name: string;
  /** Solid page colour; also the contrast reference for text. */
  bg: string;
  /** Optional gradient painted over `bg`. */
  bgImage?: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentTile: string;
  mutedTile: string;
  line: string;
  ice: string;
  water: string;
  sticker: string;
  states: Record<IceState, { color: string; bg: string }>;
  /** The card's ice-field art (no text sits on these except inside label pills). */
  art: {
    skyTop: string;
    skyBottom: string;
    waterTop: string;
    waterBottom: string;
    iceTop: string;
    iceSide: string;
    /** Aurora band colours (night themes), or none. */
    aurora: [string, string] | null;
    /** A low sun on the horizon (light themes), or none. */
    sun: string | null;
  };
}

const LIGHT_STATES: CardTheme["states"] = {
  solid: { color: "#0c6b58", bg: "#e2f0eb" },
  firm: { color: "#2c6a7e", bg: "#e2edf1" },
  thin: { color: "#8a5300", bg: "#f6ecdb" },
  cracking: { color: "#a3301c", bg: "#f5e1dc" },
  "open-water": { color: "#56626d", bg: "#e9edf2" },
  unpriced: { color: "#56626d", bg: "#e9edf2" },
};

const DARK_STATES: CardTheme["states"] = {
  solid: { color: "#5fd6ac", bg: "#123a30" },
  firm: { color: "#7cc8e0", bg: "#143445" },
  thin: { color: "#f3b860", bg: "#3d2e12" },
  cracking: { color: "#ff9580", bg: "#45201a" },
  "open-water": { color: "#b3c0cc", bg: "#1f2d39" },
  unpriced: { color: "#b3c0cc", bg: "#1f2d39" },
};

export const CARD_THEMES: Record<CardThemeId, CardTheme> = {
  snow: {
    id: "snow",
    name: "Snow",
    bg: "#f3f6f8",
    surface: "#ffffff",
    ink: "#0b1620",
    muted: "#4a5966",
    accent: "#17557f",
    accentTile: "#e4eff7",
    mutedTile: "#e9edf2",
    line: "#d5dee5",
    ice: "#bcd6e7",
    water: "#9fb4c3",
    sticker: "#ffffff",
    states: LIGHT_STATES,
    art: { skyTop: "#cfe2ef", skyBottom: "#f3f6f8", waterTop: "#8fb3cb", waterBottom: "#dbe8f1", iceTop: "#ffffff", iceSide: "#a3c8df", aurora: null, sun: "#ffffff" },
  },
  night: {
    id: "night",
    name: "Polar night",
    bg: "#0b1620",
    surface: "#13222f",
    ink: "#eef3f7",
    muted: "#a7b6c3",
    accent: "#86c8f0",
    accentTile: "#14324a",
    mutedTile: "#172634",
    line: "#2c4050",
    ice: "#3d6a88",
    water: "#516c80",
    sticker: "#eef3f7",
    states: DARK_STATES,
    art: { skyTop: "#03080e", skyBottom: "#123049", waterTop: "#103149", waterBottom: "#060f17", iceTop: "#eaf6fe", iceSide: "#5b8fb3", aurora: ["#5fd6ac", "#86c8f0"], sun: null },
  },
  aurora: {
    id: "aurora",
    name: "Aurora",
    bg: "#16173f",
    bgImage: "linear-gradient(135deg, #0d2f3f 0%, #16173f 55%, #34134d 100%)",
    surface: "#1f2350",
    ink: "#f4f6ff",
    muted: "#c2c7e8",
    accent: "#9ef0d0",
    accentTile: "#183f4a",
    mutedTile: "#23275a",
    line: "#3a3f75",
    ice: "#6fa9cc",
    water: "#5a6aa0",
    sticker: "#f4f6ff",
    states: DARK_STATES,
    art: { skyTop: "#071a2a", skyBottom: "#2b1958", waterTop: "#1d2766", waterBottom: "#0b1033", iceTop: "#f0fbff", iceSide: "#6aa2c8", aurora: ["#9ef0d0", "#c99bff"], sun: null },
  },
  ember: {
    id: "ember",
    name: "Ember",
    bg: "#fbf3e8",
    surface: "#fffaf3",
    ink: "#22150b",
    muted: "#6b5745",
    // Plum, not orange: an orange accent would read as the "cracking" state colour.
    accent: "#6e3a63",
    accentTile: "#f1e3ec",
    mutedTile: "#f2e8dc",
    line: "#e8d6c0",
    ice: "#cfe0ea",
    water: "#b7a48e",
    sticker: "#fffaf3",
    states: LIGHT_STATES,
    art: { skyTop: "#f3cfae", skyBottom: "#fbf3e8", waterTop: "#c7ab8c", waterBottom: "#f2e4d1", iceTop: "#ffffff", iceSide: "#b2cfe1", aurora: null, sun: "#fff4e0" },
  },
};

export function cardTheme(id: string | null | undefined): CardTheme {
  return (CARD_THEME_IDS as readonly string[]).includes(id ?? "") ? CARD_THEMES[id as CardThemeId] : CARD_THEMES.snow;
}

/** "snow" is the default and is left out of URLs. */
export function themeParam(id: CardThemeId): string {
  return id === "snow" ? "" : `theme=${id}`;
}

/** WCAG relative-luminance contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * A card URL tied to one report. The card route ignores `at`; it only makes the URL new for each report, so a Blink's
 * image (cached by the CDN for up to ~20 minutes per URL) is drawn from the same report as the text beside it.
 */
export function pinnedCardPath(cardPath: string, generatedAt: string): string {
  return `${cardPath}&at=${generatedAt.replace(/[^0-9]/g, "")}`;
}

/**
 * Card and page URLs for a share. Used by the share panel and by page metadata, so a shared page's og:image is
 * byte-for-byte the card URL that was previewed (and is therefore already in the CDN cache).
 */
export function shareUrls(kind: "wallet" | "token", id: string, nft: string | null, theme: CardThemeId): { cardPath: string; pagePath: string } {
  const extras = [kind === "wallet" && nft ? `nft=${nft}` : "", themeParam(theme)].filter(Boolean);
  return {
    cardPath: `/api/card?${[kind === "wallet" ? `address=${id}` : `mint=${id}`, ...extras].join("&")}`,
    pagePath: `${kind === "wallet" ? `/w/${id}` : `/t/${id}`}${extras.length ? `?${extras.join("&")}` : ""}`,
  };
}
