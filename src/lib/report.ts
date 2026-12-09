import {
  dataMode,
  solHistory30d,
  SourceLog,
  tokenOhlcv4h,
  tokenInfo,
  tokensMarket,
  USDC,
  walletBalances,
  walletPnl,
  WSOL,
  type TokenInfo,
  type WalletPnl,
} from "./coingecko";
import { gainTotals, holdingGain } from "./gains";
import { cached } from "./http";
import { classifyIce, deriveFlags, dollarsAtRisk, DUST_USD, MAX_QUOTED, STABLECOIN_MINTS } from "./ice";
import { HEADROOM_POSITIONS, HEADROOM_TARGET, rawForUsd, searchHeadroom, type Probe } from "./headroom";
import { JUPITER_QUOTE_ENDPOINT, quoteToUsdc } from "./jupiter";
import { betaFromSeries, clampBeta, type Beta } from "./winter";
import { isValidSolanaAddress, rpcHoldings } from "./solana-rpc";
import type { ExitQuote, Holding, IceState, Report, ReportGains } from "./types";

const MAX_INFO = 15;
const MAX_BETA = 10;

interface RawHolding {
  mint: string;
  isNative: boolean;
  decimals: number;
  amountRaw: string;
  amount: number;
  name?: string;
  symbol?: string;
  priceUsd?: number | null;
  priceChange24hPct?: number | null;
}

export class ReportError extends Error {
  constructor(
    public code: "invalid-address" | "holdings-unavailable",
    message: string,
  ) {
    super(message);
  }
}

/** One report per wallet per minute, shared by the page, its share card and the API (failures are not cached). */
export async function buildReport(address: string): Promise<Report> {
  if (!isValidSolanaAddress(address)) throw new ReportError("invalid-address", "That doesn't look like a Solana address.");
  return cached(`report:${address}`, 60_000, () => build(address));
}

async function build(address: string): Promise<Report> {

  const log = new SourceLog();
  const warnings: string[] = [];
  const mode = dataMode();

  // 1. Holdings
  let raw: RawHolding[] = [];
  let holdingsSource: Report["holdingsSource"] = "solana-rpc";
  if (mode === "coingecko-pro") {
    try {
      const b = await walletBalances(address, log);
      raw = b.map((x) => ({ ...x }));
      holdingsSource = "coingecko-wallet-balances";
    } catch (e) {
      warnings.push(`CoinGecko wallet balances unavailable (${short(e)}); read balances from Solana RPC instead.`);
    }
  }
  if (holdingsSource === "solana-rpc") {
    try {
      raw = await rpcHoldings(address);
      log.add("solana-rpc", "Solana RPC · token accounts", "getBalance + getTokenAccountsByOwner (jsonParsed)");
    } catch (e) {
      throw new ReportError("holdings-unavailable", `Couldn't read this wallet's balances: ${short(e)}`);
    }
  }

  // Wallet PnL (CoinGecko, Analyst+) runs alongside the pricing and quoting below; it only adds, never blocks.
  const pnlPromise: Promise<WalletPnl | Error> | null =
    mode === "coingecko-pro" ? walletPnl(address, log).catch((e: unknown) => (e instanceof Error ? e : new Error(String(e)))) : null;

  // 2. Market data for every mint (CoinGecko onchain), capped. SOL and USDC first so the basics always price.
  const priority = (m: string) => (m === WSOL ? 0 : m === USDC ? 1 : 2);
  const mints = [...new Set(raw.map((h) => h.mint))].sort((a, b) => priority(a) - priority(b)).slice(0, 120);
  if (raw.length > 120) warnings.push(`This wallet holds ${raw.length} tokens; only the first 120 were priced.`);
  const { market, failed } = await tokensMarket(mints, log);
  if (failed.length) {
    warnings.push(`Market data for ${failed.length} token(s) was rate-limited or unavailable; refresh to retry.`);
  }

  // 3. Value, drop dust, pick the positions worth quoting.
  let dustCount = 0;
  let unpricedCount = 0;
  const valued = raw
    .map((h) => {
      const m = market.get(h.mint);
      const price = m?.priceUsd ?? h.priceUsd ?? null;
      const mv = price !== null ? h.amount * price : null;
      return { h, m, price, mv };
    })
    .filter(({ mv, price }) => {
      if (price === null) {
        unpricedCount++;
        return false;
      }
      if (mv !== null && mv < DUST_USD) {
        dustCount++;
        return false;
      }
      return true;
    })
    .sort((a, b) => (b.mv ?? 0) - (a.mv ?? 0));

  if (valued.length > MAX_QUOTED) {
    warnings.push(`Showing the ${MAX_QUOTED} largest positions; ${valued.length - MAX_QUOTED} smaller ones were not quoted.`);
  }
  const selected = valued.slice(0, MAX_QUOTED);

  // 4. Token info (safety) for the largest non-stable positions.
  const infoTargets = selected.filter((x) => x.h.mint !== USDC && !x.h.isNative).slice(0, MAX_INFO);
  const infos = new Map<string, TokenInfo>();
  await Promise.all(
    infoTargets.map(async ({ h }) => {
      try {
        infos.set(h.mint, await tokenInfo(h.mint, log));
      } catch {
        /* optional: flags derived from market data still apply */
      }
    }),
  );

  // 5. Exit quotes (Jupiter): full balance, plus 10% when the full exit is not solid.
  const now = new Date();
  const holdings: Holding[] = await Promise.all(
    selected.map(async ({ h, m, price, mv }): Promise<Holding> => {
      const exit = await quote(h, mv, 1, log);
      let partialExit: ExitQuote | null = null;
      if (exit.status === "ok" && exit.ratio !== null && exit.ratio < 0.97) {
        const tenth = (BigInt(h.amountRaw) / BigInt(10)).toString();
        partialExit = await quote({ ...h, amountRaw: tenth }, mv !== null ? mv / 10 : null, 0.1, log);
      }
      const hasRoute = exit.status === "ok" || exit.status === "is-usdc";
      const state: IceState = exit.status === "error" ? "unpriced" : classifyIce(exit.ratio, hasRoute, mv !== null);
      const info = infos.get(h.mint);
      const liquidityUsd = m?.totalReserveUsd ?? null;
      return {
        mint: h.mint,
        symbol: h.isNative ? "SOL" : (m?.symbol ?? h.symbol ?? "?"),
        name: h.isNative ? "Solana" : (m?.name ?? h.name ?? "Unknown token"),
        decimals: h.decimals,
        logo: m?.logo ?? null,
        isNativeSol: h.isNative,
        amount: h.amount,
        amountRaw: h.amountRaw,
        priceUsd: price,
        priceChange24hPct: h.priceChange24hPct ?? null,
        marketValueUsd: mv,
        priceSourceId: m?.sourceId ?? null,
        exit,
        partialExit,
        state,
        liquidityUsd,
        // CoinGecko's top pool for SOL/stablecoins is often an unrelated pair; it says nothing about their exit.
        topPool: m?.topPool && !h.isNative && h.mint !== WSOL && !STABLECOIN_MINTS.has(h.mint)
          ? { address: m.topPool.address, name: m.topPool.name, dex: m.topPool.dex, createdAt: m.topPool.createdAt }
          : null,
        gtScore: info?.gtScore ?? null,
        holders: info ? { count: info.holdersCount, top10Pct: info.top10Pct } : null,
        mintAuthority: info?.mintAuthority ?? null,
        freezeAuthority: info?.freezeAuthority ?? null,
        headroom: null,
        beta: null,
        flags:
          h.mint === USDC
            ? []
            : deriveFlags({
                isStablecoin: STABLECOIN_MINTS.has(h.mint),
                liquidityUsd: h.isNative || STABLECOIN_MINTS.has(h.mint) ? null : liquidityUsd,
                marketValueUsd: mv,
                topPoolCreatedAt: h.isNative ? null : (m?.topPool?.createdAt ?? null),
                mintAuthority: info?.mintAuthority ?? null,
                freezeAuthority: info?.freezeAuthority ?? null,
                top10Pct: info?.top10Pct ?? null,
                gtScore: info?.gtScore ?? null,
                devHoldingPct: info?.devHoldingPct ?? null,
                now,
                infoSourceId: info?.sourceId ?? null,
                marketSourceId: m?.sourceId ?? null,
              }),
      };
    }),
  );

  // 6. Headroom (Jupiter) and SOL sensitivity (CoinGecko history), in parallel.
  const [, solHistorySourceId] = await Promise.all([addHeadroom(holdings, log), addBetas(holdings, log, warnings)]);

  holdings.sort((a, b) => dollarsAtRisk(b) - dollarsAtRisk(a) || (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0));

  // 7. Gain on paper vs after selling (wallet PnL × holdings × Jupiter quotes).
  const gains = await addGains(holdings, pnlPromise, warnings);

  const counts: Record<IceState, number> = { solid: 0, firm: 0, thin: 0, cracking: 0, "open-water": 0, unpriced: 0 };
  let marketUsd = 0;
  let exitUsd = 0;
  for (const h of holdings) {
    counts[h.state]++;
    if (h.marketValueUsd !== null) {
      marketUsd += h.marketValueUsd;
      exitUsd += h.exit.outUsd ?? 0;
    }
  }
  const quoteErrors = holdings.filter((h) => h.exit.status === "error").length;
  if (quoteErrors) warnings.push(`${quoteErrors} exit quote(s) failed and count as $0 exit value; refresh to retry.`);

  return {
    address,
    generatedAt: now.toISOString(),
    dataMode: mode,
    holdingsSource,
    totals: {
      marketUsd,
      exitUsd,
      haircutUsd: Math.max(0, marketUsd - exitUsd),
      haircutPct: marketUsd > 0 ? Math.max(0, (marketUsd - exitUsd) / marketUsd) : 0,
      unpricedCount,
      dustCount,
    },
    counts,
    holdings,
    sources: log.sources,
    warnings,
    winter: { solHistorySourceId },
    gains,
  };
}

async function addGains(holdings: Holding[], pnlPromise: Promise<WalletPnl | Error> | null, warnings: string[]): Promise<ReportGains> {
  if (!pnlPromise) return { status: "needs-key" };
  const pnl = await pnlPromise;
  if (pnl instanceof Error) {
    warnings.push(`CoinGecko wallet PnL unavailable (${short(pnl)}); the gain-after-selling section is left out.`);
    return { status: "unavailable", reason: short(pnl) };
  }
  for (const h of holdings) {
    h.gain = holdingGain(
      {
        amount: h.amount,
        marketValueUsd: h.marketValueUsd,
        // A failed quote is unknown, not $0; "no route" really is $0.
        exitOutUsd: h.exit.status === "ok" || h.exit.status === "no-route" ? h.exit.outUsd : null,
        stablecoin: STABLECOIN_MINTS.has(h.mint),
      },
      pnl.stats.get(h.mint),
      pnl.sourceId,
    );
  }
  if (pnl.truncated) warnings.push(`CoinGecko has trade stats for ${pnl.tokens} tokens in this wallet; only the first ${4 * 300} were read for buy prices.`);
  return {
    status: "ok",
    totals: gainTotals(holdings.map((h) => h.gain)),
    realizedUsd: pnl.realizedUsd,
    tokens: pnl.tokens,
    truncated: pnl.truncated,
    sourceId: pnl.sourceId,
  };
}

async function addHeadroom(holdings: Holding[], log: SourceLog): Promise<void> {
  const targets = [...holdings]
    .filter((h) => h.exit.status === "ok" && h.exit.ratio !== null && h.marketValueUsd !== null && !STABLECOIN_MINTS.has(h.mint))
    .sort((a, b) => (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0))
    .slice(0, HEADROOM_POSITIONS); // keeps the total under Jupiter's keyless rate limit
  await Promise.all(
    targets.map(async (h) => {
      const value = h.marketValueUsd!;
      const known: Probe[] = [{ sizeUsd: value, ratio: h.exit.ratio }];
      if (h.partialExit?.status === "ok") known.push({ sizeUsd: value / 10, ratio: h.partialExit.ratio });
      const before = known.length;
      const result = await searchHeadroom(known, async (sizeUsd) => {
        const r = await quoteToUsdc(h.mint, rawForUsd(h.amountRaw, value, sizeUsd));
        if (r.ok) return r.outUsdc / sizeUsd;
        return r.reason === "no-route" ? 0 : null;
      });
      const extra = result.probes.length - before;
      const src = log.add(
        "jupiter",
        `Jupiter · headroom search (${extra > 0 ? `quotes at ${extra} more size${extra > 1 ? "s" : ""}` : "no extra quotes needed"}, keep ≥${Math.round(HEADROOM_TARGET * 100)}%)`,
        JUPITER_QUOTE_ENDPOINT,
      );
      h.headroom = { ...result, sourceId: src.id };
    }),
  );
}

/** Returns the SOL history source id, or null when history was unavailable. */
async function addBetas(holdings: Holding[], log: SourceLog, warnings: string[]): Promise<string | null> {
  const assumed = (samples = 0): Beta => ({ value: 1, raw: null, source: "assumed", samples, sourceId: null });
  for (const h of holdings) {
    if (h.isNativeSol || h.mint === WSOL) h.beta = { value: 1, raw: 1, source: "sol", samples: 0, sourceId: null };
    else if (STABLECOIN_MINTS.has(h.mint)) h.beta = { value: 0, raw: null, source: "stablecoin", samples: 0, sourceId: null };
    else h.beta = assumed();
  }
  let sol: Awaited<ReturnType<typeof solHistory30d>>;
  try {
    sol = await solHistory30d(log);
  } catch {
    if (dataMode() !== "dev-keyless") warnings.push("SOL price history was unavailable; the winter scenario assumes every token moves 1:1 with SOL.");
    return null;
  }
  const targets = holdings
    .filter((h) => h.beta?.source === "assumed" && h.marketValueUsd !== null)
    .sort((a, b) => (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0))
    .slice(0, MAX_BETA);
  await Promise.all(
    targets.map(async (h) => {
      try {
        const { rows, sourceId } = await tokenOhlcv4h(h.mint, log);
        const { raw, samples } = betaFromSeries(rows, sol.prices);
        h.beta = raw === null ? { ...assumed(samples), sourceId } : { value: clampBeta(raw), raw, source: "measured", samples, sourceId };
      } catch {
        /* keep the 1:1 assumption, labelled as such */
      }
    }),
  );
  return sol.sourceId;
}

async function quote(h: RawHolding, marketValueUsd: number | null, fraction: number, log: SourceLog): Promise<ExitQuote> {
  if (h.mint === USDC) {
    const src = log.add("jupiter", "USDC is the exit currency (no swap needed)", "n/a");
    const outUsd = h.amount * fraction;
    return {
      fraction,
      amountRaw: h.amountRaw,
      outUsd,
      ratio: marketValueUsd && marketValueUsd > 0 ? outUsd / marketValueUsd : 1,
      priceImpactPct: 0,
      route: [],
      status: "is-usdc",
      sourceId: src.id,
    };
  }
  const r = await quoteToUsdc(h.mint, h.amountRaw);
  const src = log.add("jupiter", `Jupiter · sell ${fraction === 1 ? "all" : `${fraction * 100}%`} → USDC quote`, JUPITER_QUOTE_ENDPOINT);
  if (!r.ok) {
    return {
      fraction,
      amountRaw: h.amountRaw,
      outUsd: r.reason === "no-route" ? 0 : null,
      ratio: r.reason === "no-route" ? 0 : null,
      priceImpactPct: null,
      route: [],
      status: r.reason,
      error: r.message,
      sourceId: src.id,
    };
  }
  return {
    fraction,
    amountRaw: h.amountRaw,
    outUsd: r.outUsdc,
    ratio: marketValueUsd && marketValueUsd > 0 ? r.outUsdc / marketValueUsd : null,
    priceImpactPct: Number(r.quote.priceImpactPct) * 100,
    route: r.route,
    status: "ok",
    sourceId: src.id,
  };
}

const short = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 140);
