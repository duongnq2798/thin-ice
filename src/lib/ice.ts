import type { Flag, Holding, IceState } from "./types";

/** Exit-ratio thresholds. Product constants, shown on the Limits page. */
export const ICE_THRESHOLDS = {
  solid: 0.97,
  firm: 0.85,
  thin: 0.5,
  cracking: 0.05,
} as const;

export const DUST_USD = 0.5;

/** A wallet report quotes at most this many positions (largest first). */
export const MAX_QUOTED = 25;

export function classifyIce(ratio: number | null, hasRoute: boolean, hasPrice: boolean): IceState {
  if (!hasRoute) return "open-water";
  if (!hasPrice || ratio === null || !Number.isFinite(ratio)) return "unpriced";
  if (ratio >= ICE_THRESHOLDS.solid) return "solid";
  if (ratio >= ICE_THRESHOLDS.firm) return "firm";
  if (ratio >= ICE_THRESHOLDS.thin) return "thin";
  if (ratio >= ICE_THRESHOLDS.cracking) return "cracking";
  return "open-water";
}

export const ICE_COPY: Record<IceState, { label: string; glyph: string; plain: string }> = {
  solid: { label: "Solid", glyph: "▰", plain: "A sale of all of it at once gets back about what the screen says." },
  firm: { label: "Firm", glyph: "▱", plain: "A sale of all of it at once gets back 85% to 97% of the screen value." },
  thin: { label: "Thin ice", glyph: "◇", plain: "Selling all of it would push the price down noticeably." },
  cracking: { label: "Cracking", glyph: "✕", plain: "Most of the screen value would be missing if all of it were sold at once." },
  "open-water": { label: "Open water", glyph: "〰", plain: "One sale of all of it would get back less than 5% of the screen value." },
  unpriced: { label: "Not measured", glyph: "○", plain: "We couldn't get both a market price and a live sell quote for this one." },
};

/** Order for sorting the ice field: most dollars at risk first. */
export function dollarsAtRisk(h: Pick<Holding, "marketValueUsd" | "exit">): number {
  if (h.marketValueUsd === null) return 0;
  const out = h.exit.outUsd ?? 0;
  return Math.max(0, h.marketValueUsd - out);
}

/** Regulated/issuer-backed stablecoins (mints verified against CoinGecko onchain data, 2 Dec 2026). */
export const STABLECOIN_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
]);

interface FlagInput {
  isStablecoin?: boolean;
  liquidityUsd: number | null;
  marketValueUsd: number | null;
  topPoolCreatedAt: string | null;
  mintAuthority: boolean | null;
  freezeAuthority: boolean | null;
  top10Pct: number | null;
  gtScore: number | null;
  devHoldingPct: number | null;
  now: Date;
  infoSourceId: string | null;
  marketSourceId: string | null;
}

/** Plain-language risk flags. Every flag names the source it was derived from. */
export function deriveFlags(i: FlagInput): Flag[] {
  const flags: Flag[] = [];
  const fmtUsd = (n: number) =>
    n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}k` : `$${n.toFixed(0)}`;

  if (i.infoSourceId && i.isStablecoin) {
    if (i.mintAuthority || i.freezeAuthority) {
      flags.push({
        id: "issuer-controls",
        severity: "info",
        title: "The issuer can mint and freeze (normal for this stablecoin)",
        detail:
          "Regulated stablecoin issuers keep these powers to manage supply and comply with law. Your risk here is the issuer, not the market.",
        sourceId: i.infoSourceId,
      });
    }
  } else if (i.infoSourceId) {
    if (i.mintAuthority) {
      flags.push({
        id: "mint-authority",
        severity: "danger",
        title: "The issuer can still create more of this coin",
        detail: "Mint authority is active. New supply can be printed at any time, which dilutes every holder.",
        sourceId: i.infoSourceId,
      });
    }
    if (i.freezeAuthority) {
      flags.push({
        id: "freeze-authority",
        severity: "danger",
        title: "The issuer can freeze holders' coins",
        detail: "Freeze authority is active. The issuer could stop any holder's wallet from moving or selling this coin.",
        sourceId: i.infoSourceId,
      });
    }
    if (i.top10Pct !== null && i.top10Pct >= 50) {
      flags.push({
        id: "concentration",
        severity: i.top10Pct >= 70 ? "danger" : "warn",
        title: `10 wallets hold ${i.top10Pct.toFixed(0)}% of the supply`,
        detail: "If a few large holders sell, the price can fall fast.",
        sourceId: i.infoSourceId,
      });
    }
    if (i.devHoldingPct !== null && i.devHoldingPct >= 5) {
      flags.push({
        id: "dev-holding",
        severity: "warn",
        title: `The creator still holds ${i.devHoldingPct.toFixed(1)}%`,
        detail: "A large creator balance can be sold into the market at any time.",
        sourceId: i.infoSourceId,
      });
    }
    if (i.gtScore !== null && i.gtScore < 30) {
      flags.push({
        id: "gt-score",
        severity: "warn",
        title: `Low GT Score, GeckoTerminal's trust score (${i.gtScore.toFixed(0)}/100)`,
        detail: "GT Score blends pool, transaction, creation, info and holder signals. Low scores often mean thin or new markets.",
        sourceId: i.infoSourceId,
      });
    }
  }

  if (i.marketSourceId && i.liquidityUsd !== null) {
    if (i.liquidityUsd < 10_000) {
      flags.push({
        id: "liquidity-tiny",
        severity: "danger",
        title: `Only ${fmtUsd(i.liquidityUsd)} of liquidity across its pools`,
        detail: "Very small pools move a lot on every sale.",
        sourceId: i.marketSourceId,
      });
    } else if (i.liquidityUsd < 100_000) {
      flags.push({
        id: "liquidity-low",
        severity: "warn",
        title: `${fmtUsd(i.liquidityUsd)} of liquidity across its pools`,
        detail: "Larger sales will move the price.",
        sourceId: i.marketSourceId,
      });
    }
    if (i.marketValueUsd !== null && i.liquidityUsd > 0) {
      const share = i.marketValueUsd / i.liquidityUsd;
      if (share >= 0.05) {
        flags.push({
          id: "position-vs-liquidity",
          severity: share >= 0.2 ? "danger" : "warn",
          title:
            share >= 2
              ? `This holding is worth about ${share >= 10 ? Math.round(share) : share.toFixed(1)}× everything in its trading pools (both sides)`
              : `This holding is worth ${(share * 100).toFixed(share >= 0.1 ? 0 : 1)}% of everything in its trading pools (both sides)`,
          detail:
            "A big fish in a small pond: a sale this size moves the price a lot. Pool money is CoinGecko's total reserve across all its pools, counting both coins in each pool.",
          sourceId: i.marketSourceId,
        });
      }
    }
  }

  if (i.marketSourceId && i.topPoolCreatedAt) {
    const ageDays = (i.now.getTime() - new Date(i.topPoolCreatedAt).getTime()) / 86_400_000;
    if (ageDays >= 0 && ageDays < 7) {
      flags.push({
        id: "new-pool",
        severity: "warn",
        title: `Its main pool is ${ageDays < 1 ? "less than a day" : `${Math.floor(ageDays)} days`} old`,
        detail: "New pools have no track record and often lose liquidity quickly.",
        sourceId: i.marketSourceId,
      });
    }
  }

  const rank = { danger: 0, warn: 1, info: 2 } as const;
  return flags.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
