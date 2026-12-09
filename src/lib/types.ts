import type { GainTotals, HoldingGain } from "./gains";
import type { HeadroomResult } from "./headroom";
import type { Beta } from "./winter";

export type { Beta };
export type Provider = "coingecko" | "geckoterminal" | "jupiter" | "solana-rpc";

/** Where a number came from. Every figure in the UI links back to one of these. */
export interface Source {
  id: string;
  provider: Provider;
  /** Human label, e.g. "CoinGecko · onchain token data" */
  label: string;
  /** API path without host or key, e.g. /onchain/networks/solana/tokens/multi/{addresses} */
  endpoint: string;
  fetchedAt: string;
}

export type IceState = "solid" | "firm" | "thin" | "cracking" | "open-water" | "unpriced";

export type FlagSeverity = "info" | "warn" | "danger";

export interface Flag {
  id: string;
  severity: FlagSeverity;
  title: string;
  detail: string;
  sourceId: string;
}

export interface ExitQuote {
  fraction: number;
  amountRaw: string;
  outUsd: number | null;
  /** outUsd / (amount × market price) */
  ratio: number | null;
  priceImpactPct: number | null;
  route: string[];
  status: "ok" | "no-route" | "error" | "is-usdc" | "skipped";
  error?: string;
  sourceId: string;
}

export interface Holding {
  mint: string;
  /** Untrusted (comes from chain metadata) */
  symbol: string;
  /** Untrusted */
  name: string;
  decimals: number;
  logo: string | null;
  isNativeSol: boolean;
  amount: number;
  amountRaw: string;
  priceUsd: number | null;
  priceChange24hPct: number | null;
  marketValueUsd: number | null;
  priceSourceId: string | null;
  exit: ExitQuote;
  partialExit: ExitQuote | null;
  state: IceState;
  liquidityUsd: number | null;
  topPool: { address: string; name: string; dex: string; createdAt: string | null } | null;
  gtScore: number | null;
  holders: { count: number | null; top10Pct: number | null } | null;
  mintAuthority: boolean | null;
  freezeAuthority: boolean | null;
  flags: Flag[];
  /** Largest single sale that keeps >= 95% of screen value, measured with Jupiter quotes. Top positions only. */
  headroom: HoldingHeadroom | null;
  /** Sensitivity to SOL used by the winter scenario. */
  beta: Beta | null;
  /** Gain on paper vs after selling, at the wallet's average swap buy price (CoinGecko wallet PnL). Pro mode only. */
  gain?: HoldingGain | null;
}

export interface HoldingHeadroom extends HeadroomResult {
  sourceId: string;
}

export interface Report {
  address: string;
  generatedAt: string;
  dataMode: "coingecko-pro" | "coingecko-demo" | "dev-keyless";
  holdingsSource: "coingecko-wallet-balances" | "solana-rpc";
  totals: {
    marketUsd: number;
    exitUsd: number;
    haircutUsd: number;
    haircutPct: number;
    unpricedCount: number;
    dustCount: number;
  };
  counts: Record<IceState, number>;
  holdings: Holding[];
  sources: Source[];
  warnings: string[];
  winter: { solHistorySourceId: string | null };
  /** Absent in reports built before wallet PnL existed. */
  gains?: ReportGains;
}

export type ReportGains =
  | {
      status: "ok";
      totals: GainTotals;
      /** CoinGecko's all-time realized PnL for the wallet on Solana. */
      realizedUsd: number | null;
      tokens: number | null;
      truncated: boolean;
      sourceId: string;
    }
  /** Wallet PnL needs a CoinGecko Analyst key (demo and keyless modes skip it). */
  | { status: "needs-key" }
  | { status: "unavailable"; reason: string };
