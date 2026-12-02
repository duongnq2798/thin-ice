import type { Metadata } from "next";
import { usd } from "@/lib/format";
import { HEADROOM_CAP_USD, HEADROOM_MAX_QUOTES, HEADROOM_POSITIONS, HEADROOM_TARGET } from "@/lib/headroom";
import { DUST_USD, ICE_THRESHOLDS } from "@/lib/ice";
import { BETA_CAP, BETA_MIN_SAMPLES } from "@/lib/winter";

export const metadata: Metadata = { title: "Limits · Thin Ice" };

const ITEMS: Array<[string, string]> = [
  [
    "What \"on screen\" means",
    "Your balance multiplied by the token's market price from the CoinGecko API (onchain token data for Solana mints). It's the number most wallets and trackers show.",
  ],
  [
    "What \"if you sold everything now\" means",
    "The USDC a live Jupiter quote would pay to sell your whole balance of that token at this moment, across every route Jupiter knows. Thin Ice asks for a quote; it does not trade.",
  ],
  [
    "Quotes move",
    "A quote is a snapshot. Prices, pools and routes change every block. Selling slowly over time can get you more than one big sale; a sudden crash can get you less. Every quote shows the time it was taken.",
  ],
  [
    "Ice states are our estimate",
    `Solid means you'd keep at least ${ICE_THRESHOLDS.solid * 100}% of the screen value, firm ${ICE_THRESHOLDS.firm * 100}%, thin ${ICE_THRESHOLDS.thin * 100}%, cracking ${ICE_THRESHOLDS.cracking * 100}%; below that, or with no route at all, it's open water. These cut-offs and every flag are Thin Ice's judgement, not CoinGecko fields.`,
  ],
  [
    "How headroom is measured",
    `For your ${HEADROOM_POSITIONS} largest positions, Thin Ice asks Jupiter for sell quotes at several sizes (up to ${HEADROOM_MAX_QUOTES} extra quotes each) and reports the largest size that still kept ${HEADROOM_TARGET * 100}% of its screen value. It is a bracket between two sizes we actually quoted, not an extrapolation. We stop measuring at ${usd(HEADROOM_CAP_USD, { compact: true })}.`,
  ],
  [
    "The winter scenario is an estimate, not a forecast",
    `Each token's sensitivity to SOL is the slope of its 4-hour returns (CoinGecko onchain OHLCV) against hourly SOL prices (CoinGecko market chart) over the last 30 days, kept between 0 and ${BETA_CAP}. Tokens with fewer than ${BETA_MIN_SAMPLES} paired candles are assumed to move 1:1 with SOL, and say so; stablecoins are held at $1. The scenario keeps today's exit share, but in a real winter liquidity usually thins too, so the real number could be worse.`,
  ],
  [
    "Flags are reasons, not verdicts",
    "Mint authority, freeze authority, holder concentration, GT Score, liquidity and pool age come from CoinGecko's token data. A token without flags can still fail; a token with flags can be fine.",
  ],
  [
    "What we skip",
    `Positions worth under $${DUST_USD} and tokens with no market price are counted but not quoted. Very large wallets are capped at their 25 largest positions.`,
  ],
  [
    "Read-only",
    "Thin Ice reads public onchain balances. It never asks for a signature to build a report, and stores nothing about the wallets it reads.",
  ],
  ["Not financial advice", "Thin Ice shows market facts and estimates. What you do with them is your call."],
];

export default function LimitsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-10">
      <h1 className="font-display text-h1">What Thin Ice can and can&apos;t tell you</h1>
      <dl className="mt-10 space-y-8">
        {ITEMS.map(([t, d]) => (
          <div key={t}>
            <dt className="font-display text-title">{t}</dt>
            <dd className="mt-2 text-muted max-w-[65ch]">{d}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
