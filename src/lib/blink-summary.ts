import "server-only";
import { belowFirmCount, cardSafeText, reportHeadline } from "./card";
import { pinnedCardPath } from "./card-themes";
import { keepText, missingText, usd } from "./format";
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

/** One-paragraph answer for a Blink, written by template from the same report the site shows. */
export async function blinkSummary(address: string): Promise<BlinkSummary> {
  if (await isMintAccount(address)) {
    const t = await buildTokenReport(address);
    const sym = cardSafeText(t.symbol);
    const at10k = t.ladder.find((s) => s.sizeUsd === 10_000);
    const keep10k = at10k?.ratio != null ? `A $10k sale keeps ${keepText(at10k.ratio)}.` : "";
    const whale =
      t.whale && t.whale.outUsd !== null
        ? ` Its biggest ordinary wallet holds ${usd(t.whale.valueUsd, { compact: true })} on paper; sold at once it is quoted at ${usd(t.whale.outUsd, { compact: true })}.`
        : "";
    return {
      kind: "token",
      title: tokenHeadline(sym, t.headroom, (n) => usd(n, { compact: true })),
      description: `${keep10k}${whale} Market price from CoinGecko API, sell quotes live from Jupiter.`.trim(),
      cardPath: pinnedCardPath(`/api/card?mint=${address}`, t.generatedAt),
      pagePath: `/t/${address}`,
    };
  }
  const r = await buildReport(address);
  const priced = r.holdings.filter((h) => h.marketValueUsd !== null);
  const thin = belowFirmCount(r.holdings);
  if (priced.length === 0 || r.totals.marketUsd <= 0) {
    return {
      kind: "wallet",
      title: "No priced tokens found in this wallet",
      description: "Thin Ice found no tokens with a CoinGecko price here. Try another wallet or a token address.",
      cardPath: pinnedCardPath(`/api/card?address=${address}`, r.generatedAt),
      pagePath: `/w/${address}`,
    };
  }
  const n = r.holdings.length;
  // Same predicate as the page's H1: "solid" only when every position is Solid, failed quotes said as such.
  const head = reportHeadline(r);
  return {
    kind: "wallet",
    title: `On screen ${usd(r.totals.marketUsd, { compact: true })}. Sold all at once: ${usd(r.totals.exitUsd, { compact: true })}.`,
    description:
      `Missing if sold all at once: ${missingText(r.totals.haircutPct)} of the screen value (a what-if, nothing was sold). ` +
      (thin > 0
        ? `${thin} of ${n} positions ${thin === 1 ? "is" : "are"} below firm ice. `
        : `${[head.title, head.sub].filter(Boolean).join(" ")} `) +
      "Prices from CoinGecko API, live sell quotes from Jupiter.",
    cardPath: pinnedCardPath(`/api/card?address=${address}`, r.generatedAt),
    pagePath: `/w/${address}`,
  };
}
