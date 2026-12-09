/**
 * "Gain on paper" vs "gain after selling", per holding.
 *
 * Inputs, each traceable:
 *  - average buy price: CoinGecko wallet PnL (`average_buy_price_usd`, from the swaps CoinGecko recorded for this wallet)
 *  - amount and screen value: the report's holdings (CoinGecko wallet balances × CoinGecko price)
 *  - sale proceeds: the report's live Jupiter quote for the whole amount
 *
 * CoinGecko's own `unrealized_pnl_usd` is NOT used: it is computed on tokens bought minus tokens sold in swaps, not on
 * the balance the wallet holds now, so it drifts far from the holding when tokens move in or out by transfer
 * (seen live: a wallet holding 25 SOL with an "unrealized" −$828k on SOL). Instead the cost of what is held now is
 * taken at the wallet's average swap buy price, and the page says so.
 */

export interface PnlStat {
  mint: string;
  realizedUsd: number | null;
  avgBuyUsd: number | null;
  buyCount: number;
  /** Tokens bought in swaps CoinGecko recorded (all time), in token units. */
  boughtAmount: number | null;
}

export type HoldingGain =
  | {
      status: "ok";
      avgBuyUsd: number;
      costUsd: number;
      screenUsd: number;
      /** screen value − cost */
      paperUsd: number;
      /** Jupiter sale proceeds, or null without a quote */
      exitUsd: number | null;
      /** sale proceeds − cost, or null without a quote */
      afterSaleUsd: number | null;
      sourceId: string;
    }
  /** Stablecoins: the "gain" is rounding, and USDC is the exit currency. */
  | { status: "stablecoin" }
  /** CoinGecko recorded no swap buy of this token in this wallet (or no screen value to compare). */
  | { status: "no-buys" }
  /** Swaps bought less than the wallet holds now: most of it arrived by transfer, so its cost is unknown. */
  | { status: "not-bought-here"; boughtAmount: number; sourceId: string };

/** Rounding slack when comparing tokens bought with the balance. */
const COVER = 0.999;

export function holdingGain(
  h: { amount: number; marketValueUsd: number | null; exitOutUsd: number | null; stablecoin: boolean },
  s: PnlStat | undefined,
  sourceId: string,
): HoldingGain {
  if (h.stablecoin) return { status: "stablecoin" };
  if (!s || h.marketValueUsd === null || s.buyCount <= 0 || s.avgBuyUsd === null || s.avgBuyUsd <= 0) return { status: "no-buys" };
  if (s.boughtAmount === null || s.boughtAmount < h.amount * COVER) {
    return { status: "not-bought-here", boughtAmount: s.boughtAmount ?? 0, sourceId };
  }
  const costUsd = h.amount * s.avgBuyUsd;
  return {
    status: "ok",
    avgBuyUsd: s.avgBuyUsd,
    costUsd,
    screenUsd: h.marketValueUsd,
    paperUsd: h.marketValueUsd - costUsd,
    exitUsd: h.exitOutUsd,
    afterSaleUsd: h.exitOutUsd === null ? null : h.exitOutUsd - costUsd,
    sourceId,
  };
}

export interface GainTotals {
  /** Positions with a known cost. */
  positions: number;
  costUsd: number;
  screenUsd: number;
  paperUsd: number;
  /** Sale proceeds; a position without a quote counts $0 (as in the report's own totals). */
  exitUsd: number;
  afterSaleUsd: number;
  /** Positions with a cost but no sell quote. */
  unquoted: number;
}

export function gainTotals(gains: Array<HoldingGain | null | undefined>): GainTotals {
  const t: GainTotals = { positions: 0, costUsd: 0, screenUsd: 0, paperUsd: 0, exitUsd: 0, afterSaleUsd: 0, unquoted: 0 };
  for (const g of gains) {
    if (!g || g.status !== "ok") continue;
    t.positions++;
    t.costUsd += g.costUsd;
    t.screenUsd += g.screenUsd;
    t.paperUsd += g.paperUsd;
    if (g.exitUsd === null) t.unquoted++;
    else t.exitUsd += g.exitUsd;
  }
  t.afterSaleUsd = t.exitUsd - t.costUsd;
  return t;
}

/** One plain sentence for the totals. Numbers only from `t`; signs and words follow them. */
export function gainStory(t: GainTotals, usdFn: (n: number) => string): string {
  const coins = t.positions === 1 ? "this coin is" : `these ${t.positions} coins are`;
  const paper = usdFn(Math.abs(t.paperUsd));
  const after = usdFn(Math.abs(t.afterSaleUsd));
  if (t.paperUsd > 0 && t.afterSaleUsd < 0) {
    return `On screen ${coins} up ${paper}. Sold all at once now, you'd be down ${after}: the whole gain, and more, is on thin ice.`;
  }
  if (t.paperUsd > 0) {
    const kept = Math.min(100, Math.round((t.afterSaleUsd / t.paperUsd) * 100));
    return `On screen ${coins} up ${paper}. Sold all at once now, you'd be up ${after}: you keep ${kept}% of the gain.`;
  }
  return `On screen ${coins} down ${paper}. Sold all at once now, you'd be down ${after}.`;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

interface PnlRow {
  network?: string;
  address?: string;
  realized_pnl_usd?: unknown;
  average_buy_price_usd?: unknown;
  total_buy_count?: unknown;
  total_buy_token_amount?: unknown;
}

/** Reads one page of `GET /onchain/wallets/{address}/pnl?networks=solana`. */
export function parsePnlStats(body: unknown): { stats: Map<string, PnlStat>; realizedUsd: number | null; tokens: number | null } {
  const a = (body as { data?: { attributes?: { total_realized_pnl_usd?: unknown; total_tokens?: unknown; token_stats?: PnlRow[] } } } | null)
    ?.data?.attributes;
  const stats = new Map<string, PnlStat>();
  for (const r of a?.token_stats ?? []) {
    if (r.network !== "solana" || typeof r.address !== "string") continue;
    stats.set(r.address, {
      mint: r.address,
      realizedUsd: num(r.realized_pnl_usd),
      avgBuyUsd: num(r.average_buy_price_usd),
      buyCount: num(r.total_buy_count) ?? 0,
      boughtAmount: num(r.total_buy_token_amount),
    });
  }
  return { stats, realizedUsd: num(a?.total_realized_pnl_usd), tokens: num(a?.total_tokens) };
}
