import "server-only";
import { PublicKey } from "@solana/web3.js";
import {
  dataMode,
  holdersChart,
  solHistory30d,
  SourceLog,
  tokenInfo,
  tokenOhlcv4h,
  tokensMarket,
  topHolders,
  USDC,
  WSOL,
  type TokenInfo,
} from "./coingecko";
import { cached } from "./http";
import { classifyIce, STABLECOIN_MINTS } from "./ice";
import { searchHeadroom, type HeadroomResult, type Probe } from "./headroom";
import { JUPITER_QUOTE_ENDPOINT, quoteToUsdc } from "./jupiter";
import { rpc } from "./solana-rpc";
import { classifyHolder, decimalToRaw, isWhaleCandidate, holderTrend, LADDER_USD, rawForUsdAtPrice, type HolderKind } from "./token-math";
import type { IceState, Source } from "./types";
import { betaFromSeries, clampBeta, type Beta } from "./winter";

const TOKEN_PROGRAMS = new Set(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS14EPmN8Lpk2fMkn1N7ggvW"]);

export interface LadderStep {
  sizeUsd: number;
  outUsd: number | null;
  ratio: number | null;
  priceImpactPct: number | null;
  route: string[];
  state: IceState;
  status: "ok" | "no-route" | "error";
}

export interface HolderRow {
  rank: number;
  address: string;
  label: string | null;
  kind: HolderKind;
  pct: number | null;
  valueUsd: number | null;
}

export interface WhaleExit {
  holder: HolderRow;
  valueUsd: number;
  outUsd: number | null;
  ratio: number | null;
  status: "ok" | "no-route" | "error";
  sourceId: string;
}

export interface TokenReport {
  mint: string;
  generatedAt: string;
  dataMode: ReturnType<typeof dataMode>;
  /** Untrusted (from chain / CoinGecko) */
  symbol: string;
  /** Untrusted */
  name: string;
  logo: string | null;
  decimals: number;
  priceUsd: number;
  priceSourceId: string;
  liquidityUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  topPool: { name: string; dex: string; createdAt: string | null } | null;
  isStablecoin: boolean;
  ladder: LadderStep[];
  ladderSourceId: string;
  headroom: HeadroomResult & { sourceId: string };
  holders: { rows: HolderRow[]; updatedAt: string | null; sourceId: string } | null;
  whale: WhaleExit | null;
  holderTrend: (ReturnType<typeof holderTrend> & { sourceId: string }) | null;
  info: TokenInfo | null;
  beta: Beta | null;
  sources: Source[];
  warnings: string[];
}

export class TokenReportError extends Error {
  constructor(
    public code: "not-a-token" | "no-price" | "upstream",
    message: string,
  ) {
    super(message);
  }
}

/** True when the address is an SPL / Token-2022 mint account. Cached 1 h (mints don't stop being mints). */
export async function isMintAccount(address: string): Promise<boolean> {
  return cached(`is-mint:${address}`, 60 * 60_000, async () => {
    const r = await rpc<{ value: { owner: string; data: { parsed?: { type?: string } } } | null }>("getAccountInfo", [
      address,
      { encoding: "jsonParsed" },
    ]);
    return !!r.value && TOKEN_PROGRAMS.has(r.value.owner) && r.value.data?.parsed?.type === "mint";
  });
}

async function holderKinds(addresses: string[]): Promise<Map<string, HolderKind>> {
  const r = await rpc<{ value: Array<{ owner: string } | null> }>("getMultipleAccounts", [
    addresses,
    { encoding: "base64", dataSlice: { offset: 0, length: 0 } },
  ]);
  return new Map(
    addresses.map((a, i) => {
      let onCurve = true;
      try {
        onCurve = PublicKey.isOnCurve(new PublicKey(a).toBytes());
      } catch {
        /* keep default */
      }
      return [a, classifyHolder(r.value[i]?.owner, r.value[i] !== null, onCurve)];
    }),
  );
}

export function buildTokenReport(mint: string): Promise<TokenReport> {
  return cached(`token-report:${mint}`, 60_000, () => build(mint));
}

async function build(mint: string): Promise<TokenReport> {
  const log = new SourceLog();
  const warnings: string[] = [];
  const mode = dataMode();

  const { market } = await tokensMarket([mint], log);
  const m = market.get(mint);
  if (!m) throw new TokenReportError("no-price", "CoinGecko has no market data for this token.");
  if (m.priceUsd === null || !(m.priceUsd > 0)) throw new TokenReportError("no-price", "CoinGecko has no market price for this token.");
  const price = m.priceUsd;
  const isStablecoin = STABLECOIN_MINTS.has(mint);

  // Ladder: sell $100 … $1M into USDC (USDC itself needs no swap).
  const ladderSrc = log.add("jupiter", "Jupiter · sell-size ladder → USDC quotes ($100 to $1M)", JUPITER_QUOTE_ENDPOINT);
  const ladder: LadderStep[] = await Promise.all(
    LADDER_USD.map(async (sizeUsd): Promise<LadderStep> => {
      if (mint === USDC) return { sizeUsd, outUsd: sizeUsd, ratio: 1, priceImpactPct: 0, route: [], state: "solid", status: "ok" };
      const r = await quoteToUsdc(mint, rawForUsdAtPrice(sizeUsd, price, m.decimals));
      if (!r.ok) {
        const noRoute = r.reason === "no-route";
        return { sizeUsd, outUsd: noRoute ? 0 : null, ratio: noRoute ? 0 : null, priceImpactPct: null, route: [], state: noRoute ? "open-water" : "unpriced", status: r.reason };
      }
      const ratio = r.outUsdc / sizeUsd;
      return {
        sizeUsd,
        outUsd: r.outUsdc,
        ratio,
        priceImpactPct: Number(r.quote.priceImpactPct) * 100,
        route: r.route,
        state: classifyIce(ratio, true, true),
        status: "ok",
      };
    }),
  );

  // Headroom: bisect between ladder rungs with a few more real quotes.
  const known: Probe[] = ladder.map((s) => ({ sizeUsd: s.sizeUsd, ratio: s.ratio }));
  const hr = await searchHeadroom(
    known,
    async (sizeUsd) => {
      if (mint === USDC) return 1;
      const r = await quoteToUsdc(mint, rawForUsdAtPrice(sizeUsd, price, m.decimals));
      if (r.ok) return r.outUsdc / sizeUsd;
      return r.reason === "no-route" ? 0 : null;
    },
    { budget: 4 },
  );
  const extra = hr.probes.length - known.length;
  const hrSrc = log.add(
    "jupiter",
    `Jupiter · headroom search (${extra > 0 ? `quotes at ${extra} more size${extra > 1 ? "s" : ""}` : "no extra quotes needed"}, keep ≥95%)`,
    JUPITER_QUOTE_ENDPOINT,
  );

  // Holders, safety, trend and SOL sensitivity in parallel; each is optional.
  const [holders, info, trend, beta] = await Promise.all([
    (async () => {
      try {
        const th = await topHolders(mint, log);
        const kinds = await holderKinds(th.holders.map((h) => h.address)).catch(() => new Map<string, HolderKind>());
        return {
          rows: th.holders.map((h) => ({ rank: h.rank, address: h.address, label: h.label, kind: kinds.get(h.address) ?? "wallet", pct: h.pct, valueUsd: h.valueUsd })),
          raw: th.holders,
          updatedAt: th.updatedAt,
          sourceId: th.sourceId,
        };
      } catch {
        if (mode !== "dev-keyless") warnings.push("Top holders were unavailable for this token.");
        return null;
      }
    })(),
    tokenInfo(mint, log).catch(() => null),
    (async () => {
      try {
        const c = await holdersChart(mint, log);
        const t = holderTrend(c.points);
        return t ? { ...t, sourceId: c.sourceId } : null;
      } catch {
        return null;
      }
    })(),
    (async (): Promise<Beta | null> => {
      if (mint === WSOL) return { value: 1, raw: 1, source: "sol", samples: 0, sourceId: null };
      if (isStablecoin) return { value: 0, raw: null, source: "stablecoin", samples: 0, sourceId: null };
      try {
        const [sol, candles] = await Promise.all([solHistory30d(log), tokenOhlcv4h(mint, log)]);
        const { raw, samples } = betaFromSeries(candles.rows, sol.prices);
        return raw === null
          ? { value: 1, raw: null, source: "assumed", samples, sourceId: candles.sourceId }
          : { value: clampBeta(raw), raw, source: "measured", samples, sourceId: candles.sourceId };
      } catch {
        return null;
      }
    })(),
  ]);

  // The whale: the largest holder that is an ordinary wallet (not a pool, vault or lock program).
  let whale: WhaleExit | null = null;
  const top = holders?.rows.find(isWhaleCandidate);
  if (holders && top && mint !== USDC) {
    const raw = holders.raw.find((h) => h.address === top.address)!;
    const amountRaw = decimalToRaw(raw.amount, m.decimals);
    const valueUsd = (Number(raw.amount) || 0) * price;
    if (amountRaw !== "0" && valueUsd > 0) {
      const r = await quoteToUsdc(mint, amountRaw);
      const src = log.add("jupiter", "Jupiter · quote to sell the largest wallet's whole balance → USDC", JUPITER_QUOTE_ENDPOINT);
      whale = r.ok
        ? { holder: top, valueUsd, outUsd: r.outUsdc, ratio: r.outUsdc / valueUsd, status: "ok", sourceId: src.id }
        : { holder: top, valueUsd, outUsd: r.reason === "no-route" ? 0 : null, ratio: r.reason === "no-route" ? 0 : null, status: r.reason, sourceId: src.id };
    }
  }

  return {
    mint,
    generatedAt: new Date().toISOString(),
    dataMode: mode,
    symbol: mint === WSOL ? "SOL" : m.symbol,
    name: mint === WSOL ? "Solana" : m.name,
    logo: m.logo,
    decimals: m.decimals,
    priceUsd: price,
    priceSourceId: m.sourceId,
    liquidityUsd: m.totalReserveUsd,
    fdvUsd: m.fdvUsd,
    marketCapUsd: m.marketCapUsd,
    volume24hUsd: m.volume24hUsd,
    topPool: m.topPool && mint !== WSOL && !isStablecoin ? { name: m.topPool.name, dex: m.topPool.dex, createdAt: m.topPool.createdAt } : null,
    isStablecoin,
    ladder,
    ladderSourceId: ladderSrc.id,
    headroom: { ...hr, sourceId: hrSrc.id },
    holders: holders ? { rows: holders.rows, updatedAt: holders.updatedAt, sourceId: holders.sourceId } : null,
    whale,
    holderTrend: trend,
    info,
    beta,
    sources: log.sources,
    warnings,
  };
}
