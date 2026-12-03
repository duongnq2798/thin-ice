import "server-only";
import { cardSafeText } from "./card";
import { pct, usd } from "./format";
import { buildReport } from "./report";
import { tokenHeadline } from "./token-math";
import { buildTokenReport, isMintAccount } from "./token-report";

export interface BlinkSummary {
  kind: "wallet" | "token";
  title: string;
  description: string;
  /** Path of the share card for this address (same card the site makes). */
  cardPath: string;
  /** Path of the full report on the site. */
  pagePath: string;
}

const THIN = new Set(["thin", "cracking", "open-water"]);

/** "under 0.1%", "100%", "87.3%": never a misleading 0.0% or 100.0%. */
export function keepPct(r: number | null): string {
  if (r === null) return "n/a";
  if (r < 0.001) return "under 0.1%";
  return pct(Math.min(r, 1), r >= 0.995 ? 0 : 1);
}

/** One-paragraph answer for a Blink, written by template from the same report the site shows. */
export async function blinkSummary(address: string): Promise<BlinkSummary> {
  if (await isMintAccount(address)) {
    const t = await buildTokenReport(address);
    const sym = cardSafeText(t.symbol);
    const at10k = t.ladder.find((s) => s.sizeUsd === 10_000);
    const keep10k = at10k?.ratio != null ? `A $10k sale keeps ${keepPct(at10k.ratio)}.` : "";
    const whale =
      t.whale && t.whale.outUsd !== null
        ? ` Its biggest ordinary wallet holds ${usd(t.whale.valueUsd, { compact: true })} on paper; sold at once it is quoted at ${usd(t.whale.outUsd, { compact: true })}.`
        : "";
    return {
      kind: "token",
      title: tokenHeadline(sym, t.headroom, (n) => usd(n, { compact: true })),
      description: `${keep10k}${whale} Market price from CoinGecko API, sell quotes live from Jupiter.`.trim(),
      cardPath: `/api/card?mint=${address}`,
      pagePath: `/t/${address}`,
    };
  }
  const r = await buildReport(address);
  const priced = r.holdings.filter((h) => h.marketValueUsd !== null);
  const thin = r.holdings.filter((h) => THIN.has(h.state)).length;
  if (priced.length === 0 || r.totals.marketUsd <= 0) {
    return {
      kind: "wallet",
      title: "No priced tokens found in this wallet",
      description: "Thin Ice found no tokens with a CoinGecko price here. Try another wallet or a token address.",
      cardPath: `/api/card?address=${address}`,
      pagePath: `/w/${address}`,
    };
  }
  const kept = r.totals.marketUsd > 0 ? r.totals.exitUsd / r.totals.marketUsd : null;
  return {
    kind: "wallet",
    title: `On screen ${usd(r.totals.marketUsd, { compact: true })}. Sold now: ${usd(r.totals.exitUsd, { compact: true })}.`,
    description:
      `Selling every position at once keeps ${keepPct(kept)} of the screen value. ` +
      (thin > 0 ? `${thin} of ${r.holdings.length} positions are on thin ice or worse. ` : `All ${r.holdings.length} positions are on firm ice. `) +
      "Prices from CoinGecko API, live sell quotes from Jupiter.",
    cardPath: `/api/card?address=${address}`,
    pagePath: `/w/${address}`,
  };
}
