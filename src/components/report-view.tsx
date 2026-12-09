import Link from "next/link";
import { Fragment } from "react";
import { BELOW_FIRM, belowFirmCount, plainWords, reportHeadline, walletShareText } from "@/lib/card";
import type { CardThemeId } from "@/lib/card-themes";
import { headroomSummary, smallerSaleBeatsWhole } from "@/lib/headroom";
import { DUST_USD, ICE_COPY } from "@/lib/ice";
import { BIGGER_SALE_ANCHOR } from "@/lib/limits";
import { amount, amountCompact, groupAddress, keepText, missingText, price, usd } from "@/lib/format";
import type { Flag, Holding, IceState, Report, Source } from "@/lib/types";
import { GainLine, GainsPanel, gainEvidence } from "./gains-panel";
import { IceSlab, STATE_COLOR } from "./ice-slab";
import { OwnerBanner } from "./owner-banner";
import { SharePanel } from "./share-panel";
import { SourceChip } from "./source-chip";
import { SourcesXray } from "./sources-xray";
import { StepToSolid } from "./step-to-solid";
import { Untrusted } from "./untrusted";
import { WinterPanel } from "./winter-panel";

const ORDER: IceState[] = ["cracking", "open-water", "thin", "firm", "solid", "unpriced"];

type SmallerSale = { sizeUsd: number; outUsd: number };

export function ReportView({ report, nft = null, theme = "snow" }: { report: Report; nft?: string | null; theme?: CardThemeId }) {
  const sources = new Map(report.sources.map((s) => [s.id, s]));
  const providers = new Set(report.sources.map((s) => s.provider));
  const { totals } = report;
  const maxValue = Math.max(1, ...report.holdings.map((h) => h.marketValueUsd ?? 0));
  const head = reportHeadline(report);
  const below = belowFirmCount(report.holdings);
  const plain = plainWords(report);
  const belowStates = ORDER.filter((s) => BELOW_FIRM.includes(s) && report.counts[s] > 0);
  const otherStates = ORDER.filter((s) => !BELOW_FIRM.includes(s) && report.counts[s] > 0);
  const hidden = totals.dustCount + totals.unpricedCount;
  // "A smaller sale was quoted higher than all of it": the full sentence once (first row), a short line after that.
  const smaller = new Map<string, SmallerSale | null>(
    report.holdings.map((h) => [
      h.mint,
      h.headroom && h.marketValueUsd !== null ? smallerSaleBeatsWhole(h.headroom.probes, h.marketValueUsd, h.exit) : null,
    ]),
  );
  const firstSmaller = report.holdings.find((h) => smaller.get(h.mint))?.mint ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {report.dataMode === "dev-keyless" && (
        <p className="ledger mb-6 rounded-card border border-dashed border-line-strong bg-surface px-4 py-3 text-caption text-muted">
          Development mode: onchain data from the keyless GeckoTerminal API (CoinGecko&apos;s onchain backend). The
          submitted build runs on a CoinGecko API key.
        </p>
      )}

      <section aria-labelledby="summary" className="pt-4">
        <p className="text-small text-muted mb-3">
          Wallet{" "}
          <span className="sr-only">{report.address}</span>
          <span className="ledger text-ink inline-flex flex-wrap gap-x-[0.4em] align-top" aria-hidden="true">
            {groupAddress(report.address).map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </span>
        </p>
        <h1 id="summary" className="font-display text-h1 text-ink max-w-4xl">
          {head.title}
        </h1>
        {head.sub && <p className="mt-3 text-lead text-muted max-w-3xl">{head.sub}</p>}

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          {belowStates.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span id="below-firm" className="text-small font-medium text-ink">
                Below firm ice:
              </span>
              <ul className="flex flex-wrap gap-2" aria-labelledby="below-firm">
                {belowStates.map((s) => (
                  <StateChip key={s} state={s} count={report.counts[s]} />
                ))}
              </ul>
            </div>
          )}
          {otherStates.length > 0 &&
            (below > 0 ? (
              // A visible label of its own, so the Firm and Solid chips never read as part of "Below firm ice".
              <div className="flex flex-wrap items-center gap-2">
                <span id="other-states" className="text-small font-medium text-ink">
                  The other {report.holdings.length - below}:
                </span>
                <ul className="flex flex-wrap gap-2" aria-labelledby="other-states">
                  {otherStates.map((s) => (
                    <StateChip key={s} state={s} count={report.counts[s]} />
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="flex flex-wrap gap-2" aria-label="Positions by ice state">
                {otherStates.map((s) => (
                  <StateChip key={s} state={s} count={report.counts[s]} />
                ))}
              </ul>
            ))}
          {hidden > 0 && (
            <p className="rounded-pill border border-dashed border-line-strong px-3 py-1.5 text-small text-muted">
              {hidden} tiny or unpriced coin{hidden === 1 ? "" : "s"} left out of the totals and not quoted (under $
              {DUST_USD.toFixed(2)}, or no market price)
            </p>
          )}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="On screen" sub="balance × CoinGecko market price" value={usd(totals.marketUsd)} />
          <Stat
            label="If you sold everything now"
            sub="one live Jupiter quote per coin, whole amount at once, paid in USDC (a dollar coin)"
            value={usd(totals.exitUsd)}
            emphasis
          />
          <Stat
            label="Missing if sold all at once"
            note="A what-if: nothing was sold and no money left the wallet."
            sub={`${missingText(totals.haircutPct)} of the screen value`}
            value={usd(totals.haircutUsd)}
            tone={totals.haircutPct >= 0.1 ? "cracking" : totals.haircutPct >= 0.03 ? "thin" : "solid"}
          />
        </div>
        <p className="mt-3 text-caption text-muted">
          Tags show where a number came from: <span className="ledger">CG</span> = CoinGecko,{" "}
          {providers.has("geckoterminal") && (
            <>
              <span className="ledger">GT</span> = GeckoTerminal (CoinGecko&apos;s onchain data),{" "}
            </>
          )}
          <span className="ledger">JUP</span> = a live Jupiter quote
          {providers.has("solana-rpc") && (
            <>
              , <span className="ledger">RPC</span> = read straight from the Solana network
            </>
          )}
          . Click one to see the exact call.
        </p>

        {plain.length > 0 && (
          <div className="mt-6 max-w-3xl rounded-card border border-line bg-surface px-5 py-4">
            <h2 className="text-small font-medium text-muted">In plain words</h2>
            <p className="mt-1 text-body text-ink">
              {plain.map((seg, i) =>
                typeof seg === "string" ? <Fragment key={i}>{seg}</Fragment> : <Untrusted key={i} text={seg.symbol} max={14} className="font-semibold" />,
              )}
            </p>
          </div>
        )}
      </section>

      <OwnerBanner owner={report.address} />

      {report.warnings.length > 0 && (
        <ul className="mt-6 space-y-1 text-small text-thin">
          {report.warnings.map((w, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden="true">◇</span>
              {w}
            </li>
          ))}
        </ul>
      )}

      <GainsPanel report={report} sources={sources} />

      <section aria-labelledby="field" className="mt-14">
        <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
          <h2 id="field" className="font-display text-h2">
            The ice field
          </h2>
          <p className="text-small text-muted hidden sm:block">Most dollars at risk first</p>
        </div>
        {report.holdings.length === 0 ? (
          <div className="mt-6 rounded-card border border-dashed border-line-strong p-10 text-center">
            <IceSlab state="open-water" ratio={0} seed="empty" className="mx-auto h-12 w-64" />
            <h3 className="mt-4 font-display text-title">No priced tokens in this wallet</h3>
            <p className="mt-2 text-muted">Either it&apos;s empty, or it only holds dust and tokens CoinGecko has no market for.</p>
          </div>
        ) : (
          <>
            <p className="mt-3 text-caption text-muted">
              Thickness = share of the screen value you&apos;d keep if you sold it all now. Width = position size.
            </p>
            <ol className="mt-1 divide-y divide-line">
              {report.holdings.map((h, i) => (
                <li key={h.mint} className="floe-in" style={{ animationDelay: `${Math.min(i, 10) * 60}ms` }}>
                  <Floe
                    h={h}
                    sources={sources}
                    widthFrac={widthFrac(h.marketValueUsd, maxValue)}
                    owner={report.address}
                    smaller={smaller.get(h.mint) ?? null}
                    fullNote={h.mint === firstSmaller}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {report.holdings.length > 0 && (
        <WinterPanel
          rows={report.holdings.map((h) => ({
            mint: h.mint,
            symbol: h.symbol,
            marketValueUsd: h.marketValueUsd,
            exitRatio: h.exit.ratio,
            beta: h.beta,
          }))}
          todayScreen={totals.marketUsd}
          todayExit={totals.exitUsd}
          sources={Object.fromEntries(report.sources.map((s) => [s.id, s]))}
          solHistorySourceId={report.winter.solHistorySourceId}
        />
      )}

      <SharePanel
        kind="wallet"
        id={report.address}
        initialNft={nft}
        initialTheme={theme}
        shareText={walletShareText(report)}
      />

      <SourcesXray
        sources={report.sources}
        intro={
          <>
            Report built {new Date(report.generatedAt).toUTCString()}. Holdings read from{" "}
            {report.holdingsSource === "solana-rpc" ? "Solana RPC" : "the CoinGecko wallet balances endpoint"}. Quotes are
            point-in-time and change with the market.
          </>
        }
      />
    </div>
  );
}

function Stat({
  label,
  note,
  sub,
  value,
  emphasis,
  tone,
}: {
  label: string;
  /** Read before the number (in ink, not muted), e.g. that a scary-looking figure is only a what-if. */
  note?: string;
  sub: string;
  value: string;
  emphasis?: boolean;
  tone?: "solid" | "thin" | "cracking";
}) {
  return (
    <div className={`rounded-card border p-5 ${emphasis ? "border-accent bg-surface" : "border-line bg-surface"}`}>
      <p className="text-small text-muted">{label}</p>
      {note && <p className="mt-1 text-small font-medium text-ink">{note}</p>}
      <p
        className="ledger mt-2 text-h2 leading-none"
        style={tone ? { color: `var(--color-${tone})` } : { color: "var(--color-ink)" }}
      >
        {value}
      </p>
      <p className="mt-2 text-caption text-muted">{sub}</p>
    </div>
  );
}

function StateChip({ state, count }: { state: IceState; count: number }) {
  return (
    <li className="flex items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1.5 text-small">
      <span aria-hidden="true" style={{ color: STATE_COLOR[state] }}>
        {ICE_COPY[state].glyph}
      </span>
      <span className="text-ink">{ICE_COPY[state].label}</span>
      <span className="ledger text-muted">{count}</span>
    </li>
  );
}

/** Log-scaled so a $5 position is still visible next to a $50k one. */
function widthFrac(value: number | null, max: number): number {
  if (!value || value <= 0) return 0.3;
  return 0.3 + 0.7 * (Math.log10(1 + value) / Math.log10(1 + max));
}

function Floe({
  h,
  sources,
  widthFrac,
  owner,
  smaller,
  fullNote,
}: {
  h: Holding;
  sources: Map<string, Source>;
  widthFrac: number;
  owner: string;
  smaller: SmallerSale | null;
  fullNote: boolean;
}) {
  const copy = ICE_COPY[h.state];
  // The state describes one sale of the whole holding, so say so on the row, and never blame the coin itself.
  // A Solid row says nothing more: the chip already reads "Solid · for all X at once", and the page states that
  // reassurance once (spec 9.1 #8), not once per row.
  const plainLine =
    h.exit.status === "no-route"
      ? "Jupiter found no way to sell it on Solana's on-chain markets right now."
      : h.state === "solid"
        ? null
        : copy.plain;
  const ratio = h.exit.ratio;
  const loss = h.marketValueUsd !== null && h.exit.outUsd !== null ? Math.max(0, h.marketValueUsd - h.exit.outUsd) : null;
  return (
    <article className="py-6 grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,14rem)] md:items-center">
      <div className="flex items-center gap-3 min-w-0">
        {h.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={h.logo} alt="" width={36} height={36} referrerPolicy="no-referrer" className="size-9 rounded-full bg-sunk shrink-0" />
        ) : (
          <span className="size-9 rounded-full bg-sunk shrink-0" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="text-body text-ink">
            <Untrusted text={h.symbol} max={14} className="font-semibold" />
          </p>
          <p className="text-caption text-muted truncate">
            <Untrusted text={h.name} max={28} /> · <span className="ledger">{amount(h.amount)}</span>
          </p>
        </div>
      </div>

      <div>
        <IceSlab state={h.state} ratio={ratio} seed={h.mint} widthFrac={widthFrac} className="h-14 w-full" />
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-small">
          <span aria-hidden="true" style={{ color: STATE_COLOR[h.state] }}>
            {copy.glyph}
          </span>
          <span className="font-medium" style={{ color: STATE_COLOR[h.state] }}>
            {copy.label}
          </span>
          {h.state !== "unpriced" && (
            <span className="text-muted">
              · for all <span className="ledger">{amountCompact(h.amount)}</span> <Untrusted text={h.symbol} max={14} /> at once
            </span>
          )}
        </p>
        {plainLine && <p className="mt-0.5 text-caption text-muted">{plainLine}</p>}
      </div>

      <div className="md:text-right">
        <p className="ledger text-small text-muted">
          {usd(h.marketValueUsd)} on screen <SourceChip id={h.priceSourceId} sources={sources} />
        </p>
        <p className="ledger text-title text-ink">
          {h.exit.status === "no-route" ? "No sell quote" : usd(h.exit.outUsd)} <SourceChip id={h.exit.sourceId} sources={sources} />
        </p>
        <p className="ledger text-caption text-muted">
          {ratio !== null ? `you keep ${keepText(ratio)}` : "not measured"}
          {loss !== null && loss >= 0.5 ? ` · −${usd(loss)}` : ""}
        </p>
        {h.headroom && h.marketValueUsd !== null && <HeadroomLine h={h} sources={sources} />}
        <GainLine h={h} sources={sources} />
      </div>

      {smaller && h.exit.outUsd !== null && (
        <SmallerSaleNote smaller={smaller} wholeUsd={h.exit.outUsd} full={fullNote} sourceId={smallerSourceId(h, smaller)} sources={sources} />
      )}

      {h.exit.status === "ok" && h.marketValueUsd !== null && (
        <StepToSolid
          owner={owner}
          mint={h.mint}
          symbol={h.symbol}
          decimals={h.decimals}
          amountRaw={h.amountRaw}
          marketValueUsd={h.marketValueUsd}
          isNativeSol={h.isNativeSol}
          headroomOkUsd={h.headroom?.okUsd ?? null}
          headroomCapped={h.headroom?.capped ?? false}
        />
      )}

      {(h.flags.length > 0 || h.exit.status === "ok" || h.gain?.status === "ok" || h.gain?.status === "not-bought-here") && (
        <details className="md:col-span-3 group rounded-card bg-surface border border-line">
          <summary className="cursor-pointer list-none px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-small">
            <span className="text-accent font-medium group-open:hidden">Why? See the evidence</span>
            <span className="text-accent font-medium hidden group-open:inline">Hide evidence</span>
            {h.flags.slice(0, 2).map((f) => (
              <FlagPill key={f.id} f={f} />
            ))}
            {h.flags.length > 2 && <span className="text-muted">+{h.flags.length - 2} more</span>}
          </summary>
          <Evidence h={h} sources={sources} />
        </details>
      )}
    </article>
  );
}

function HeadroomLine({ h, sources }: { h: Holding; sources: Map<string, Source> }) {
  const hr = h.headroom!;
  const s = headroomSummary(hr, h.marketValueUsd ?? 0);
  const ok = usd(s.okUsd, { compact: true });
  const times = s.kind === "room" && s.multiple && s.multiple >= 1.5 && s.multiple < 100 ? (s.multiple >= 10 ? `${Math.round(s.multiple)}` : s.multiple.toFixed(1)) : null;
  // "at least": okUsd is the largest size Jupiter actually quoted at 95%+, never an interpolation.
  // Brackets come from sizes Jupiter actually quoted: "at least $56k (under $75k)" (spec 9.1 #10).
  const under = hr.failUsd !== null ? ` (under ${usd(hr.failUsd, { compact: true })})` : "";
  const text =
    s.kind === "none" ? (
      hr.failUsd !== null ? `Even a ${usd(hr.failUsd, { compact: true })} sale loses more than 5%.` : "Even a small sale loses more than 5%."
    ) : s.kind === "partial" ? (
      `At least ${ok}${under} sells in one go keeping 95%+.`
    ) : (
      <>
        The market for <Untrusted text={h.symbol} max={14} /> takes at least {ok} in one sale at 95%+
        {times ? ` (${times}× this holding)` : ""}.
      </>
    );
  const tone = s.kind === "none" || s.kind === "partial" ? "var(--color-thin)" : "var(--color-solid)";
  return (
    <p className="mt-1 text-caption" title="Largest single sale that keeps at least 95% of its screen value, measured with live Jupiter quotes">
      <span style={{ color: tone }}>{text}</span> <SourceChip id={hr.sourceId} sources={sources} />
    </p>
  );
}

/**
 * The source of the winning smaller-sale probe: the report's own "sell 10%" quote when that is the one (it is seeded
 * into the headroom probes at a tenth of the value), otherwise the headroom search.
 */
function smallerSourceId(h: Holding, smaller: SmallerSale): string | null {
  const value = h.marketValueUsd;
  if (value !== null && h.partialExit?.status === "ok" && Math.abs(smaller.sizeUsd - value / 10) <= value * 1e-9) {
    return h.partialExit.sourceId;
  }
  return h.headroom?.sourceId ?? null;
}

/** Jupiter quoted a smaller sale higher than the whole holding. States what came back; does not guess why. */
function SmallerSaleNote({
  smaller,
  wholeUsd,
  full,
  sourceId,
  sources,
}: {
  smaller: SmallerSale;
  wholeUsd: number;
  full: boolean;
  sourceId: string | null;
  sources: Map<string, Source>;
}) {
  const size = usd(smaller.sizeUsd, { compact: true });
  const paid = usd(smaller.outUsd, { compact: true });
  return (
    <p className="md:col-span-3 text-small text-muted">
      <span aria-hidden="true">◇ </span>
      {full ? (
        <>
          Jupiter&apos;s quote for the whole amount ({usd(wholeUsd)}) came back lower than its quote for {size} of it ({paid}). Thin
          Ice shows each quote as Jupiter returned it.
        </>
      ) : (
        <>
          A {size} sale was quoted at {paid}, more than the whole amount.
        </>
      )}{" "}
      <SourceChip id={sourceId} sources={sources} />{" "}
      <Link href={`/limits#${BIGGER_SALE_ANCHOR}`} className="text-accent underline underline-offset-2">
        Why?
      </Link>
    </p>
  );
}

const SEV = {
  danger: { color: "var(--color-cracking)", glyph: "✕" },
  warn: { color: "var(--color-thin)", glyph: "◇" },
  info: { color: "var(--color-muted)", glyph: "○" },
};

function FlagPill({ f }: { f: Flag }) {
  return (
    <span className="inline-flex items-center gap-1.5" style={{ color: SEV[f.severity].color }}>
      <span aria-hidden="true">{SEV[f.severity].glyph}</span>
      {f.title}
    </span>
  );
}

function Evidence({ h, sources }: { h: Holding; sources: Map<string, Source> }) {
  const rows: Array<[string, React.ReactNode, string | null]> = [
    ["CoinGecko market price", price(h.priceUsd), h.priceSourceId],
    [
      "Sell 100% → USDC",
      h.exit.status === "ok"
        ? `${usd(h.exit.outUsd)} · price impact ${h.exit.priceImpactPct?.toFixed(2)}%`
        : h.exit.status === "is-usdc"
          ? "Already USDC"
          : h.exit.status === "no-route"
            ? "No route found"
            : "Quote failed",
      h.exit.sourceId,
    ],
  ];
  if (h.partialExit && h.partialExit.status === "ok") {
    rows.push([
      "Sell 10% → USDC",
      `${usd(h.partialExit.outUsd)} · you keep ${keepText(h.partialExit.ratio)}`,
      h.partialExit.sourceId,
    ]);
  }
  if (h.exit.route.length) rows.push(["Route", h.exit.route.join(" → "), h.exit.sourceId]);
  if (h.headroom) {
    const hr = h.headroom;
    rows.push([
      "Largest sale keeping 95%+",
      hr.okUsd === null
        ? `none: even ${usd(hr.failUsd)} kept less`
        : hr.capped
          ? `at least ${usd(hr.okUsd, { compact: true })} (we stop measuring above that)`
          : `between ${usd(hr.okUsd, { compact: true })} and ${usd(hr.failUsd, { compact: true })}`,
      hr.sourceId,
    ]);
    rows.push([
      "Sizes quoted",
      hr.probes.map((p) => `${usd(p.sizeUsd, { compact: true })} → ${p.ratio === null ? "failed" : keepText(p.ratio)}`).join(" · "),
      hr.sourceId,
    ]);
  }
  rows.push(...gainEvidence(h));
  if (h.liquidityUsd !== null) rows.push(["Liquidity across all pools", usd(h.liquidityUsd), h.priceSourceId]);
  if (h.topPool)
    rows.push([
      "Main pool",
      <span key="p">
        <Untrusted text={h.topPool.name} max={30} /> on {h.topPool.dex}
        {h.topPool.createdAt ? ` · since ${h.topPool.createdAt.slice(0, 10)}` : ""}
      </span>,
      h.priceSourceId,
    ]);
  const infoSrc = h.flags.find((f) => ["mint-authority", "freeze-authority", "concentration", "issuer-controls", "gt-score", "dev-holding"].includes(f.id))?.sourceId ?? null;
  if (h.gtScore !== null) rows.push(["GT Score", `${h.gtScore.toFixed(0)} / 100`, infoSrc]);
  if (h.holders?.top10Pct != null) rows.push(["Top 10 holders own", `${h.holders.top10Pct.toFixed(1)}%`, infoSrc]);
  if (h.mintAuthority !== null) rows.push(["Mint authority", h.mintAuthority ? "Active" : "Revoked", infoSrc]);
  if (h.freezeAuthority !== null) rows.push(["Freeze authority", h.freezeAuthority ? "Active" : "Revoked", infoSrc]);

  return (
    <div className="border-t border-line px-4 py-4 grid gap-6 lg:grid-cols-2">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
        {rows.map(([k, v, src]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="ledger text-ink">
              {v} <SourceChip id={src} sources={sources} />
            </dd>
          </div>
        ))}
      </dl>
      {h.flags.length > 0 && (
        <ul className="space-y-3">
          {h.flags.map((f) => (
            <li key={f.id} className="text-small">
              <FlagPill f={f} />
              <p className="text-muted mt-0.5 pl-5">{f.detail}</p>
            </li>
          ))}
          <li className="text-caption text-muted pl-5">Flags and ice states are Thin Ice estimates, not CoinGecko fields.</li>
        </ul>
      )}
    </div>
  );
}
