import "server-only";
import { SourceLog, tokensMarket, trendingSolanaTokens, USDC, WSOL } from "./coingecko";
import { cached } from "./http";
import { classifyIce, STABLECOIN_MINTS } from "./ice";
import { JUPITER_QUOTE_ENDPOINT, quoteToUsdc } from "./jupiter";
import { rawForUsdAtPrice } from "./token-math";
import type { IceState, Source } from "./types";

/** The home page's live ice field: what a single sale of this size keeps, for each trending token. */
export const FIELD_SALE_USD = 10_000;
export const FIELD_TOKENS = 8;

export interface FieldSlab {
  mint: string;
  /** Untrusted (from chain / CoinGecko) */
  symbol: string;
  state: IceState;
  ratio: number | null;
  outUsd: number | null;
  liquidityUsd: number | null;
}

export interface LiveField {
  generatedAt: string;
  saleUsd: number;
  slabs: FieldSlab[];
  sources: Source[];
}

/** The hero lets a visitor switch the sale size; each size is its own set of live quotes. */
export const FIELD_SIZES = [10_000, 100_000] as const;
export type FieldSize = (typeof FIELD_SIZES)[number];

/** Cached 5 minutes per size: one CoinGecko trending call, one market call, ≤ 8 Jupiter quotes. */
export function liveField(saleUsd: FieldSize = FIELD_SALE_USD): Promise<LiveField> {
  return cached(`live-field:${saleUsd}`, 5 * 60_000, () => build(saleUsd));
}

/** The same tokens and prices for every sale size, so switching sizes compares like with like. */
function fieldBase() {
  return cached("live-field:base", 5 * 60_000, async () => {
    const log = new SourceLog();
    const { mints } = await trendingSolanaTokens(log);
    const candidates = mints.filter((m) => m !== WSOL && m !== USDC && !STABLECOIN_MINTS.has(m)).slice(0, FIELD_TOKENS);
    const { market } = await tokensMarket(candidates, log);
    return { candidates, market, sources: log.sources };
  });
}

async function build(saleUsd: number): Promise<LiveField> {
  const base0 = await fieldBase();
  const { candidates, market } = base0;
  const log = new SourceLog();
  log.sources.push(...base0.sources);
  log.add("jupiter", `Jupiter · sell $${saleUsd / 1000}k of each → USDC quote`, JUPITER_QUOTE_ENDPOINT);
  const slabs = await Promise.all(
    candidates.map(async (mint): Promise<FieldSlab | null> => {
      const m = market.get(mint);
      if (!m || m.priceUsd === null || !(m.priceUsd > 0)) return null;
      const r = await quoteToUsdc(mint, rawForUsdAtPrice(saleUsd, m.priceUsd, m.decimals));
      const base = { mint, symbol: m.symbol, liquidityUsd: m.totalReserveUsd };
      if (!r.ok) {
        return r.reason === "no-route"
          ? { ...base, state: "open-water", ratio: 0, outUsd: 0 }
          : { ...base, state: "unpriced", ratio: null, outUsd: null };
      }
      const ratio = r.outUsdc / saleUsd;
      return { ...base, state: classifyIce(ratio, true, true), ratio, outUsd: r.outUsdc };
    }),
  );
  return { generatedAt: new Date().toISOString(), saleUsd: saleUsd, slabs: slabs.filter((s): s is FieldSlab => s !== null), sources: log.sources };
}
