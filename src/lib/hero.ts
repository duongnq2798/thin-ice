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

/** Cached 5 minutes: one CoinGecko trending call, one market call, ≤ 8 Jupiter quotes. */
export function liveField(): Promise<LiveField> {
  return cached("live-field", 5 * 60_000, build);
}

async function build(): Promise<LiveField> {
  const log = new SourceLog();
  const { mints } = await trendingSolanaTokens(log);
  const candidates = mints.filter((m) => m !== WSOL && m !== USDC && !STABLECOIN_MINTS.has(m)).slice(0, FIELD_TOKENS);
  const { market } = await tokensMarket(candidates, log);
  log.add("jupiter", `Jupiter · sell $${FIELD_SALE_USD / 1000}k of each → USDC quote`, JUPITER_QUOTE_ENDPOINT);
  const slabs = await Promise.all(
    candidates.map(async (mint): Promise<FieldSlab | null> => {
      const m = market.get(mint);
      if (!m || m.priceUsd === null || !(m.priceUsd > 0)) return null;
      const r = await quoteToUsdc(mint, rawForUsdAtPrice(FIELD_SALE_USD, m.priceUsd, m.decimals));
      const base = { mint, symbol: m.symbol, liquidityUsd: m.totalReserveUsd };
      if (!r.ok) {
        return r.reason === "no-route"
          ? { ...base, state: "open-water", ratio: 0, outUsd: 0 }
          : { ...base, state: "unpriced", ratio: null, outUsd: null };
      }
      const ratio = r.outUsdc / FIELD_SALE_USD;
      return { ...base, state: classifyIce(ratio, true, true), ratio, outUsd: r.outUsdc };
    }),
  );
  return { generatedAt: new Date().toISOString(), saleUsd: FIELD_SALE_USD, slabs: slabs.filter((s): s is FieldSlab => s !== null), sources: log.sources };
}
