import { cardSafeText } from "./card";
import type { IceState } from "./types";

/**
 * The home page's share card (src/app/opengraph-image.tsx). One idea: what a sale shows on screen next to what a live
 * Jupiter quote pays. Every number comes from the home page's own live field (src/lib/hero.ts liveField); when that
 * has nothing honest to show, the card is the concept version with no numbers at all.
 */

export interface HomeCardSlab {
  mint: string;
  symbol: string;
  state: IceState;
  ratio: number | null;
  outUsd: number | null;
}

export interface HomeCardField {
  generatedAt: string;
  saleUsd: number;
  slabs: ReadonlyArray<HomeCardSlab>;
}

export type HomeCardModel =
  | {
      kind: "live";
      /** Sanitised CoinGecko symbol (untrusted text). */
      symbol: string;
      mint: string;
      /** The sale size quoted, valued at the CoinGecko price (hero.ts FIELD_SALE_USD). */
      screenText: string;
      /** What the live Jupiter quote pays in USDC for that sale. */
      paysText: string;
      /** 0..1, only for the drawn thickness of the sold floe. */
      drawRatio: number;
      state: IceState;
      /** The UTC day the quote was taken, e.g. "4 Dec 2026" (the card re-renders hourly). */
      day: string;
    }
  | { kind: "concept" };

/** States that keep under 85% of the screen value (thin, cracking, open water): the gap is worth a card. */
const WEAK: ReadonlySet<IceState> = new Set(["thin", "cracking", "open-water"]);

/**
 * The example the card shows: the most-trending token (the field keeps CoinGecko's trending order) whose real quote
 * keeps under 85%. Not the scariest one: the first one, so the card is not cherry-picked. A coin with no route at all
 * (outUsd 0) has no "pays" number, and an unpriced one has no quote, so neither qualifies.
 */
export function pickHomeExample(slabs: ReadonlyArray<HomeCardSlab>): HomeCardSlab | null {
  return (
    slabs.find(
      (s) =>
        WEAK.has(s.state) &&
        s.outUsd !== null &&
        Number.isFinite(s.outUsd) &&
        s.outUsd > 0 &&
        s.ratio !== null &&
        Number.isFinite(s.ratio) &&
        s.ratio > 0 &&
        s.ratio < 0.85,
    ) ?? null
  );
}

/** Whole dollars with separators ("$10,000", "$6,120"); cents only under $10 ("$4.27"), never "$0". */
export function cardDollars(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n < 0.01) return "under $0.01";
  if (n < 10) return `$${n.toFixed(2)}`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The UTC day ("4 Dec 2026") of an ISO time; null when the time is not a valid date. */
export function cardDay(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Live card when the field loaded and has an honest example; the concept card (no numbers) otherwise. */
export function homeCardModel(field: HomeCardField | null): HomeCardModel {
  if (!field || !(field.saleUsd > 0)) return { kind: "concept" };
  const ex = pickHomeExample(field.slabs);
  const day = cardDay(field.generatedAt);
  if (!ex || ex.outUsd === null || ex.ratio === null || !day) return { kind: "concept" };
  return {
    kind: "live",
    symbol: cardSafeText(ex.symbol, 12),
    mint: ex.mint,
    screenText: cardDollars(field.saleUsd),
    paysText: cardDollars(ex.outUsd),
    drawRatio: Math.max(0.08, Math.min(1, ex.ratio)),
    state: ex.state,
    day,
  };
}
