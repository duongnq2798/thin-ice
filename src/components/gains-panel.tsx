import Link from "next/link";
import { gainStory } from "@/lib/gains";
import { signedUsd, usd } from "@/lib/format";
import { GAIN_ANCHOR } from "@/lib/limits";
import type { Holding, Report, Source } from "@/lib/types";
import { SourceChip } from "./source-chip";
import { Untrusted } from "./untrusted";

const tone = (n: number) => (n > 0 ? "var(--color-solid)" : n < 0 ? "var(--color-cracking)" : "var(--color-ink)");

/**
 * Gain on paper vs gain after selling, for the coins this wallet bought in swaps CoinGecko recorded.
 * Every figure is a sum of per-holding numbers shown on the rows below (CoinGecko buy price × amount, CoinGecko
 * screen value, Jupiter quote).
 */
export function GainsPanel({ report, sources }: { report: Report; sources: Map<string, Source> }) {
  const g = report.gains;
  if (!g || g.status === "unavailable") return null;
  if (g.status === "needs-key") {
    return (
      <p className="mt-10 text-caption text-muted max-w-3xl">
        Gain after selling is off in this mode: it reads CoinGecko&apos;s wallet PnL endpoint, which needs a CoinGecko
        Analyst key.
      </p>
    );
  }
  const t = g.totals;
  const transferred = report.holdings.filter((h) => h.gain?.status === "not-bought-here").length;
  const noBuys = report.holdings.filter((h) => h.gain?.status === "no-buys").length;
  const stables = report.holdings.filter((h) => h.gain?.status === "stablecoin").length;
  const lostToIce = t.paperUsd - t.afterSaleUsd; // = screen − sale proceeds, for these coins only

  return (
    <section aria-labelledby="gains" className="mt-14 rounded-card border border-line bg-surface p-5 sm:p-7">
      <h2 id="gains" className="font-display text-h2">
        Your gain: on paper, and after selling
      </h2>
      {t.positions === 0 ? (
        <p className="mt-3 text-body text-muted max-w-[62ch]">
          CoinGecko recorded no swap that bought the coins this wallet holds now, so there is no buy price to measure a
          gain from. <SourceChip id={g.sourceId} sources={sources} />
        </p>
      ) : (
        <>
          <p className="mt-3 text-lead text-ink max-w-[62ch]">{gainStory(t, (n) => usd(n))}</p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Figure
              label="Gain on screen"
              value={signedUsd(t.paperUsd)}
              color={tone(t.paperUsd)}
              sub={`${usd(t.screenUsd)} on screen − ${usd(t.costUsd)} paid`}
              chip={<SourceChip id={g.sourceId} sources={sources} />}
            />
            <Figure
              label="Gain if sold all at once now"
              value={signedUsd(t.afterSaleUsd)}
              color={tone(t.afterSaleUsd)}
              sub={`${usd(t.exitUsd)} from live Jupiter quotes − ${usd(t.costUsd)} paid`}
              emphasis
            />
            <Figure
              label="Eaten by thin ice"
              value={lostToIce > 0 ? usd(lostToIce) : "$0"}
              color={lostToIce > 0 ? "var(--color-thin)" : "var(--color-ink)"}
              sub="the same coins: screen value minus what a sale pays"
            />
          </div>

          <p className="mt-5 text-caption text-muted max-w-[75ch]">
            &ldquo;Paid&rdquo; = the amount held now × the average price this wallet paid for it in the swaps CoinGecko
            recorded, so it covers {t.positions} coin{t.positions === 1 ? "" : "s"}.
            {transferred > 0 &&
              ` ${transferred} more ${transferred === 1 ? "was" : "were"} mostly received by transfer (swaps bought less than the balance), so the cost is unknown and left out.`}
            {noBuys > 0 && ` ${noBuys} ${noBuys === 1 ? "has" : "have"} no recorded buy.`}
            {stables > 0 && ` ${stables} ${stables === 1 ? "is a stablecoin" : "are stablecoins"}, left out.`}
            {t.unquoted > 0 && ` ${t.unquoted} had no sell quote and count $0 in the sale.`} A what-if: nothing was sold.
            {g.realizedUsd !== null && (
              <>
                {" "}
                Already realized, all time, per CoinGecko: <span className="ledger">{signedUsd(g.realizedUsd)}</span>
                {g.tokens !== null ? ` across ${g.tokens.toLocaleString("en-US")} tokens` : ""}.
              </>
            )}{" "}
            <SourceChip id={g.sourceId} sources={sources} />{" "}
            <Link href={`/limits#${GAIN_ANCHOR}`} className="text-accent underline underline-offset-2">
              How this is measured
            </Link>
          </p>
        </>
      )}
    </section>
  );
}

function Figure({
  label,
  value,
  color,
  sub,
  chip,
  emphasis,
}: {
  label: string;
  value: string;
  color: string;
  sub: string;
  chip?: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className={`rounded-card border p-5 bg-snow ${emphasis ? "border-accent" : "border-line"}`}>
      <p className="text-small text-muted">{label}</p>
      <p className="ledger mt-2 text-h2 leading-none" style={{ color }}>
        {value} {chip}
      </p>
      <p className="mt-2 text-caption text-muted">{sub}</p>
    </div>
  );
}

/** One line under a row's quote: bought at, gain on screen → gain after selling. */
export function GainLine({ h, sources }: { h: Holding; sources: Map<string, Source> }) {
  const g = h.gain;
  if (!g || g.status !== "ok") return null;
  return (
    <p className="ledger mt-1 text-caption text-muted" title="Average price this wallet paid in swaps CoinGecko recorded, × the amount held now">
      Gain <span style={{ color: tone(g.paperUsd) }}>{signedUsd(g.paperUsd, { compact: true })}</span> on screen →{" "}
      <span style={{ color: tone(g.afterSaleUsd ?? 0) }}>{g.afterSaleUsd === null ? "n/a" : signedUsd(g.afterSaleUsd, { compact: true })}</span> sold now{" "}
      <SourceChip id={g.sourceId} sources={sources} />
    </p>
  );
}

/** Evidence rows for the "Why?" panel. */
export function gainEvidence(h: Holding): Array<[string, React.ReactNode, string | null]> {
  const g = h.gain;
  if (!g) return [];
  if (g.status === "ok") {
    return [
      ["Average buy price (this wallet)", usd(g.avgBuyUsd), g.sourceId],
      ["Paid for the amount held", usd(g.costUsd), g.sourceId],
      ["Gain on screen → sold now", `${signedUsd(g.paperUsd)} → ${g.afterSaleUsd === null ? "n/a" : signedUsd(g.afterSaleUsd)}`, g.sourceId],
    ];
  }
  if (g.status === "not-bought-here") {
    return [
      [
        "Buy price",
        <span key="b">
          unknown: swaps bought {g.boughtAmount.toLocaleString("en-US", { maximumFractionDigits: 4 })} <Untrusted text={h.symbol} max={14} />,
          less than held now
        </span>,
        g.sourceId,
      ],
    ];
  }
  return [];
}
