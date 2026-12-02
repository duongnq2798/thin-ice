import { dollarsAtRisk } from "./ice";
import type { IceState, Report } from "./types";
import { winterTotals } from "./winter";

/** Everything the share card shows. Every number comes from the same report the page shows. */
export interface CardData {
  address: string;
  generatedAt: string;
  headline: string;
  marketUsd: number;
  exitUsd: number;
  haircutUsd: number;
  haircutPct: number;
  winter30Exit: number;
  positions: number;
  thinCount: number;
  slabs: Array<{ symbol: string; state: IceState; ratio: number; valueUsd: number }>;
  dataMode: Report["dataMode"];
}

const THIN: IceState[] = ["thin", "cracking", "open-water"];

export function cardHeadline(haircutPct: number, positions: number, thinCount: number): string {
  // Third person: anyone can make a card for any public wallet, so the card never claims to be the owner.
  if (positions === 0) return "Nothing here to melt.";
  if (thinCount > 0) return `${thinCount} of ${positions} positions are on thin ice.`;
  if (haircutPct < 0.01) return "This wallet's ice is solid.";
  if (haircutPct < 0.05) return "This wallet's ice is firm.";
  return `${Math.round(haircutPct * 100)}% of this wallet is thin ice.`;
}

/** Token symbols are untrusted on-chain text: printable Latin only, no control or bidi characters, short. */
export function cardSafeText(s: string, max = 10): string {
  const clean = s.replace(/[^\x20-\x7E -ɏ]/g, "").trim();
  if (!clean) return "?";
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function toCardData(r: Report): CardData {
  const thinCount = r.holdings.filter((h) => THIN.includes(h.state)).length;
  const winter = winterTotals(
    r.holdings.map((h) => ({ marketValueUsd: h.marketValueUsd, exitRatio: h.exit.ratio, beta: h.beta })),
    0.3,
  );
  const slabs = [...r.holdings]
    .filter((h) => h.marketValueUsd !== null)
    .sort((a, b) => dollarsAtRisk(b) - dollarsAtRisk(a) || (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0))
    .slice(0, 6)
    .map((h) => ({
      symbol: cardSafeText(h.symbol),
      state: h.state,
      ratio: Math.max(0, Math.min(1, h.exit.ratio ?? 0)),
      valueUsd: h.marketValueUsd ?? 0,
    }));
  return {
    address: r.address,
    generatedAt: r.generatedAt,
    headline: cardHeadline(r.totals.haircutPct, r.holdings.length, thinCount),
    marketUsd: r.totals.marketUsd,
    exitUsd: r.totals.exitUsd,
    haircutUsd: r.totals.haircutUsd,
    haircutPct: r.totals.haircutPct,
    winter30Exit: winter.exit,
    positions: r.holdings.length,
    thinCount,
    slabs,
    dataMode: r.dataMode,
  };
}
