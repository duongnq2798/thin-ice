import { missingText, usd } from "./format";
import { headroomSummary } from "./headroom";
import { classifyIce, dollarsAtRisk, ICE_THRESHOLDS, MAX_QUOTED } from "./ice";
import type { Holding, IceState, Report } from "./types";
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
  /** `ratio` is the quote ratio as returned (null when the quote failed); the card clamps it only to draw the slab. */
  slabs: Array<{ symbol: string; state: IceState; ratio: number | null; exitStatus: Holding["exit"]["status"]; valueUsd: number }>;
  dataMode: Report["dataMode"];
  /** exitUsd ÷ marketUsd (null for an empty wallet), and its ice state with the page's thresholds. */
  keepRatio: number | null;
  keepState: IceState;
  /** Gain on paper vs after selling (CoinGecko wallet PnL), when it covers at least one position. */
  gains: { positions: number; paperUsd: number; afterSaleUsd: number } | null;
}

/**
 * States whose full sale keeps less than ICE_THRESHOLDS.firm (or found no route). The page groups exactly these
 * chips under "Below firm ice", and every headline count (page, share text, card, Blink) uses the same set.
 */
export const BELOW_FIRM: IceState[] = ["cracking", "open-water", "thin"];

export function belowFirmCount(holdings: Array<Pick<Holding, "state">>): number {
  return holdings.filter((h) => BELOW_FIRM.includes(h.state)).length;
}

/** Positions whose live sell quote failed: shown as "Not measured" and counted as $0 exit in the totals. */
export function failedQuoteCount(holdings: Array<Pick<Holding, "exit">>): number {
  return holdings.filter((h) => h.exit.status === "error").length;
}

/**
 * True only when every position shown is Solid (a sale of all of it keeps 97%+). It is the only case where any copy
 * (page, plain words, share text, Blink) may say a wallet sells "for about what the screen says".
 */
export function allSolid(holdings: Array<Pick<Holding, "state">>): boolean {
  return holdings.length > 0 && holdings.every((h) => h.state === "solid");
}

export function cardHeadline(haircutPct: number, positions: number, thinCount: number): string {
  // Third person: anyone can make a card for any public wallet, so the card never claims to be the owner.
  if (positions === 0) return "Nothing here to melt.";
  if (thinCount > 0) return `${thinCount} of ${positions} positions ${thinCount === 1 ? "is" : "are"} below firm ice.`;
  if (haircutPct < 0.01) return "This wallet's ice is solid.";
  if (haircutPct < 0.05) return "This wallet's ice is firm.";
  return `${missingText(haircutPct)} of this wallet would be missing if sold all at once.`;
}

type ReportLike = Pick<Report, "holdings" | "totals">;

/** The wallet page's H1 (matches the chips) and the longer sentence under it. */
export function reportHeadline(r: ReportLike): { title: string; sub: string | null } {
  const n = r.holdings.length;
  if (n === 0) return { title: "Nothing here to melt.", sub: null };
  const below = belowFirmCount(r.holdings);
  const firm = Math.round(ICE_THRESHOLDS.firm * 100);
  if (below === 0) {
    if (allSolid(r.holdings)) return { title: "Solid ground. No position is below firm ice.", sub: null };
    const failed = failedQuoteCount(r.holdings);
    if (failed > 0) {
      return {
        title: "No measured position is below firm ice.",
        sub: `${failed} of ${n} sell quote${n === 1 ? "" : "s"} failed, so ${failed === 1 ? "it counts" : "they count"} as $0 in the totals below.`,
      };
    }
    return { title: "No position is below firm ice.", sub: `Sold all at once, each would get back at least ${firm}% of its screen value.` };
  }
  return {
    title: `${below} of ${n} positions ${below === 1 ? "is" : "are"} below firm ice.`,
    sub: `Sold all at once, ${below === 1 ? "it" : "each of them"} would get back less than ${firm}% of its screen value.`,
  };
}

/** The text the share panel pre-fills. Same predicate as the H1: "about what the screen says" only when all Solid. */
export function walletShareText(r: ReportLike): string {
  if (allSolid(r.holdings)) {
    return "How thick is this wallet's ice? Solid: each position could be sold all at once for about what the screen says.";
  }
  return `How thick is this wallet's ice? ${reportHeadline(r).title}`;
}

/** Plain text, with untrusted token symbols kept apart so the page can render them sanitized. */
export type PlainSegment = string | { symbol: string };

/**
 * "In plain words" for a wallet report: at most two sentences, built only from the report's own totals, its
 * biggest gap and that coin's headroom. Describes; never advises.
 */
export function plainWords(r: ReportLike): PlainSegment[] {
  const n = r.holdings.length;
  if (n === 0) return [];
  const { totals } = r;
  const scope = n >= MAX_QUOTED ? `its ${MAX_QUOTED} largest coins` : n === 1 ? "the coin shown below" : `the ${n} coins shown below`;
  const exit = usd(totals.exitUsd);
  const market = usd(totals.marketUsd);

  if (allSolid(r.holdings)) {
    const subject = n === 1 ? "The coin shown below" : `Each of ${scope}`;
    return [`${subject} could be sold all at once for about what the screen says: ${exit} in live sell quotes against ${market} on screen.`];
  }

  const out: PlainSegment[] = [
    `Selling ${n === 1 ? scope : `each of ${scope}`} all at once would get ${exit} in live sell quotes, against ${market} on screen.`,
  ];
  const top = [...r.holdings].sort((a, b) => dollarsAtRisk(b) - dollarsAtRisk(a))[0];
  const gap = dollarsAtRisk(top);
  if (totals.haircutUsd <= 0 || gap <= 0) return out;
  const share = gap / totals.haircutUsd;
  const lead = share >= 0.9 ? "Almost all of the gap is " : share >= 0.5 ? "Most of the gap is " : "The largest part of the gap is ";
  let tail = ".";
  if (top.exit.status === "error") tail = ", whose sell quote failed (counted as $0).";
  else if (top.exit.status === "no-route") tail = ", which got no sell quote at all.";
  else if (top.headroom && top.marketValueUsd !== null) {
    const s = headroomSummary(top.headroom, top.marketValueUsd);
    if (s.kind === "partial" && s.okUsd !== null) tail = `: at least ${usd(s.okUsd, { compact: true })} of it sells in one go keeping 95%+.`;
    else if (s.kind === "none") {
      // Name the smallest size actually quoted below 95%, instead of assuming it was a small one.
      const f = top.headroom.failUsd;
      tail = f !== null ? `: even a ${usd(f, { compact: true })} sale of it gets back less than 95%.` : ": even a small sale of it gets back less than 95%.";
    }
  }
  out.push(` ${lead}`, { symbol: top.symbol }, tail);
  return out;
}

/** Token symbols are untrusted on-chain text: printable Latin only, no control or bidi characters, short. */
export function cardSafeText(s: string, max = 10): string {
  const clean = s.replace(/[^\x20-\x7E -ɏ]/g, "").trim();
  if (!clean) return "?";
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function toCardData(r: Report): CardData {
  const thinCount = belowFirmCount(r.holdings);
  const winter = winterTotals(
    r.holdings.map((h) => ({ marketValueUsd: h.marketValueUsd, exitRatio: h.exit.ratio, beta: h.beta })),
    0.3,
  );
  const keepRatio = r.totals.marketUsd > 0 ? r.totals.exitUsd / r.totals.marketUsd : null;
  const g = r.gains;
  const slabs = [...r.holdings]
    .filter((h) => h.marketValueUsd !== null)
    .sort((a, b) => dollarsAtRisk(b) - dollarsAtRisk(a) || (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0))
    .slice(0, 6)
    .map((h) => ({
      symbol: cardSafeText(h.symbol),
      state: h.state,
      ratio: h.exit.ratio,
      exitStatus: h.exit.status,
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
    keepRatio,
    keepState: keepRatio === null ? "unpriced" : classifyIce(keepRatio, true, true),
    gains: g && g.status === "ok" && g.totals.positions > 0 ? { positions: g.totals.positions, paperUsd: g.totals.paperUsd, afterSaleUsd: g.totals.afterSaleUsd } : null,
  };
}
