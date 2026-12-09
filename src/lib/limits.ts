/**
 * The /limits page copy. Kept out of the page file so it can be tested (src/lib/limits.test.ts) and so every number
 * in it comes from the constant the app actually uses.
 */
import { usd } from "./format";
import { HEADROOM_CAP_USD, HEADROOM_FLOOR_USD, HEADROOM_MAX_QUOTES, HEADROOM_POSITIONS, HEADROOM_TARGET } from "./headroom";
import { DUST_USD, ICE_THRESHOLDS, MAX_QUOTED, STABLECOIN_MINTS } from "./ice";
import { BETA_CAP, BETA_MIN_SAMPLES } from "./winter";

/** Anchor of the "Why a bigger sale can pay less" entry. The wallet report's "Why?" link points here. */
export const BIGGER_SALE_ANCHOR = "bigger-sale-pays-less";
export const GAIN_ANCHOR = "how-the-gain-is-measured";

/** Display names for the mints in STABLECOIN_MINTS (src/lib/ice.ts). The list itself comes from that set. */
export const STABLECOIN_SYMBOLS: Record<string, string> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: "USDC",
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "USDT",
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo": "PYUSD",
  USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA: "USDS",
};
/** A mint added to STABLECOIN_MINTS without a name above still shows, as its shortened address. */
const STABLECOINS = new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format(
  [...STABLECOIN_MINTS].map((m) => STABLECOIN_SYMBOLS[m] ?? `${m.slice(0, 4)}…${m.slice(-4)}`),
);
const KEEP = `${Math.round(HEADROOM_TARGET * 100)}%`;
const CAP = usd(HEADROOM_CAP_USD, { compact: true });

export interface LimitsItem {
  /** Stable anchor id, for entries other pages link to. */
  id?: string;
  title: string;
  body: string;
}

export const LIMITS_ITEMS: LimitsItem[] = [
  {
    title: "What \"on screen\" means",
    body: "Your balance multiplied by the token's market price from the CoinGecko API (onchain token data for Solana mints). It's the number most wallets and trackers show.",
  },
  {
    title: "What \"if you sold everything now\" means",
    body: "The USDC a live Jupiter quote would pay to sell your whole balance of that token at this moment, across every route Jupiter knows. Thin Ice asks for a quote; it does not trade.",
  },
  {
    title: "Which markets count",
    body: "Sell prices come from Jupiter, a service that finds the best price across Solana's on-chain markets: mostly trading pools that anyone can sell into directly. Centralized exchanges like Coinbase or Binance, where a company matches buyers and sellers on its own books, are not counted. Thin Ice can't see whether a holding would sell there.",
  },
  {
    title: "Quotes move",
    body: "A quote is a snapshot. Prices, pools and routes change every block. Selling slowly over time can get you more than one big sale; a sudden crash can get you less. Every quote shows when it was taken, to within 30 seconds (the same quote is reused for that long).",
  },
  {
    id: BIGGER_SALE_ANCHOR,
    title: "Why a bigger sale can pay less",
    body: `Sometimes Jupiter's quote for a whole holding comes back with fewer dollars than its quote for only part of it. Thin Ice doesn't adjust or explain these quotes: it shows each one as Jupiter returned it. That's why, for the largest positions, a report also shows the largest single sale that kept ${KEEP} of its screen value.`,
  },
  {
    title: "Ice states are our estimate",
    body: `Solid means a sale of the whole holding keeps at least ${ICE_THRESHOLDS.solid * 100}% of the screen value, firm ${ICE_THRESHOLDS.firm * 100}%, thin ${ICE_THRESHOLDS.thin * 100}%, cracking ${ICE_THRESHOLDS.cracking * 100}%; below that, or when Jupiter found no way to sell it at all, it's open water. These cut-offs and every flag are Thin Ice's judgement, not CoinGecko fields.`,
  },
  {
    title: "How headroom is measured",
    body: `For the ${HEADROOM_POSITIONS} largest positions that have a sell quote (stablecoins skipped), Thin Ice asks Jupiter for sell quotes at up to ${HEADROOM_MAX_QUOTES} more sizes and reports the largest sale that still kept ${KEEP} of its screen value. If selling the whole holding keeps ${KEEP} or more, it tries bigger sales, up to ${CAP}; once a sale of ${CAP} or more passes, it stops and the report says "at least ${CAP} (we stop measuring above that)". If the whole holding keeps less, it tries smaller sales, down to $${HEADROOM_FLOOR_USD}, so for a very large holding the answer can be well above ${CAP}. Every size shown is one Jupiter actually quoted: the answer sits between the largest size that kept ${KEEP} and the smallest that didn't, never an extrapolation.`,
  },
  {
    title: "The winter scenario is an estimate, not a forecast",
    body: `Each token's sensitivity to SOL is the slope of its 4-hour returns (CoinGecko onchain OHLCV) against hourly SOL prices (CoinGecko market chart) over the last 30 days, kept between 0 and ${BETA_CAP}. Tokens with fewer than ${BETA_MIN_SAMPLES} paired candles are assumed to move 1:1 with SOL, and say so. ${STABLECOINS} are held at today's price (they're built to stay at $1); other dollar coins are treated like any other token. The scenario keeps today's exit share, but in a real winter liquidity usually thins too, so the real number could be worse.`,
  },
  {
    id: GAIN_ANCHOR,
    title: "How the gain is measured",
    body: "\"Paid\" is the amount the wallet holds now × the average price it paid for that token in the swaps CoinGecko recorded (CoinGecko wallet PnL, all time). It is an average, not your real tax lots. If swaps bought less than the wallet holds now, most of it arrived by transfer or airdrop, so the cost is unknown and the coin is left out; tokens received by transfer on top of swap buys are still priced at the swap average. Gain on screen = screen value − paid; gain if sold now = the Jupiter quote − paid. CoinGecko's own \"unrealized PnL\" is not used: it counts tokens bought minus sold in swaps, not what the wallet holds now. Needs a CoinGecko Analyst key; without one the section is off.",
  },
  {
    title: "Flags are reasons, not verdicts",
    body: "Mint authority, freeze authority, holder concentration, GT Score, liquidity and pool age come from CoinGecko's token data. A token without flags can still fail; a token with flags can be fine.",
  },
  {
    title: "What we skip",
    body: `Positions worth under ${usd(DUST_USD)} and tokens with no market price are left out of the totals and not quoted. Very large wallets are capped at their ${MAX_QUOTED} largest positions.`,
  },
  {
    title: "Read-only",
    body: "Thin Ice reads public onchain balances. It never asks for a signature to build a report, and stores nothing about the wallets it reads.",
  },
  { title: "Not financial advice", body: "Thin Ice shows market facts and estimates. What you do with them is your call." },
];
