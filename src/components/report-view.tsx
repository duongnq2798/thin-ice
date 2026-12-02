import { headroomSummary } from "@/lib/headroom";
import { ICE_COPY } from "@/lib/ice";
import { amount, groupAddress, pct, price, usd } from "@/lib/format";
import type { Flag, Holding, IceState, Report, Source } from "@/lib/types";
import { IceSlab, STATE_COLOR } from "./ice-slab";
import { OwnerBanner } from "./owner-banner";
import { SourceChip } from "./source-chip";
import { StepToSolid } from "./step-to-solid";
import { Untrusted } from "./untrusted";
import { WinterPanel } from "./winter-panel";

const ORDER: IceState[] = ["cracking", "open-water", "thin", "firm", "solid", "unpriced"];

export function ReportView({ report }: { report: Report }) {
  const sources = new Map(report.sources.map((s) => [s.id, s]));
  const { totals } = report;
  const maxValue = Math.max(1, ...report.holdings.map((h) => h.marketValueUsd ?? 0));
  const atRisk = report.holdings.filter((h) => h.state === "thin" || h.state === "cracking" || h.state === "open-water");
  const headline =
    report.holdings.length === 0
      ? "Nothing here to melt."
      : atRisk.length === 0
        ? "Solid ground. You could sell everything for about what the screen says."
        : `${atRisk.length} of ${report.holdings.length} positions are on thin ice.`;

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
          {headline}
        </h1>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="On screen" sub="balance × CoinGecko market price" value={usd(totals.marketUsd)} />
          <Stat
            label="If you sold everything now"
            sub="sum of live Jupiter quotes into USDC"
            value={usd(totals.exitUsd)}
            emphasis
          />
          <Stat
            label="Lost to thin ice"
            sub={`${pct(totals.haircutPct)} of the screen value`}
            value={usd(totals.haircutUsd)}
            tone={totals.haircutPct >= 0.1 ? "cracking" : totals.haircutPct >= 0.03 ? "thin" : "solid"}
          />
        </div>

        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Positions by ice state">
          {ORDER.filter((s) => report.counts[s] > 0).map((s) => (
            <li key={s} className="flex items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1.5 text-small">
              <span aria-hidden="true" style={{ color: STATE_COLOR[s] }}>
                {ICE_COPY[s].glyph}
              </span>
              <span className="text-ink">{ICE_COPY[s].label}</span>
              <span className="ledger text-muted">{report.counts[s]}</span>
            </li>
          ))}
          {totals.dustCount + totals.unpricedCount > 0 && (
            <li className="flex items-center gap-2 rounded-pill border border-dashed border-line-strong px-3 py-1.5 text-small text-muted">
              {totals.dustCount + totals.unpricedCount} dust or unpriced tokens not shown
            </li>
          )}
        </ul>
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
                  <Floe h={h} sources={sources} widthFrac={widthFrac(h.marketValueUsd, maxValue)} owner={report.address} />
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

      <SourcesXray report={report} />
    </div>
  );
}

function Stat({
  label,
  sub,
  value,
  emphasis,
  tone,
}: {
  label: string;
  sub: string;
  value: string;
  emphasis?: boolean;
  tone?: "solid" | "thin" | "cracking";
}) {
  return (
    <div className={`rounded-card border p-5 ${emphasis ? "border-accent bg-surface" : "border-line bg-surface"}`}>
      <p className="text-small text-muted">{label}</p>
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

/** Log-scaled so a $5 position is still visible next to a $50k one. */
function widthFrac(value: number | null, max: number): number {
  if (!value || value <= 0) return 0.3;
  return 0.3 + 0.7 * (Math.log10(1 + value) / Math.log10(1 + max));
}

function Floe({ h, sources, widthFrac, owner }: { h: Holding; sources: Map<string, Source>; widthFrac: number; owner: string }) {
  const copy = ICE_COPY[h.state];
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
        <p className="mt-2 flex items-center gap-2 text-small">
          <span aria-hidden="true" style={{ color: STATE_COLOR[h.state] }}>
            {copy.glyph}
          </span>
          <span className="font-medium" style={{ color: STATE_COLOR[h.state] }}>
            {copy.label}
          </span>
          <span className="text-muted">· {copy.plain}</span>
        </p>
      </div>

      <div className="md:text-right">
        <p className="ledger text-small text-muted">
          {usd(h.marketValueUsd)} on screen <SourceChip id={h.priceSourceId} sources={sources} />
        </p>
        <p className="ledger text-title text-ink">
          {h.exit.status === "no-route" ? "No buyer" : usd(h.exit.outUsd)} <SourceChip id={h.exit.sourceId} sources={sources} />
        </p>
        <p className="ledger text-caption text-muted">
          {ratio !== null ? `you keep ${pct(Math.min(ratio, 1), ratio >= 0.995 ? 0 : 1)}` : "not measured"}
          {loss !== null && loss >= 0.5 ? ` · −${usd(loss)}` : ""}
        </p>
        {h.headroom && h.marketValueUsd !== null && <HeadroomLine h={h} sources={sources} />}
      </div>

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

      {(h.flags.length > 0 || h.exit.status === "ok") && (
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
  const text =
    s.kind === "none"
      ? "No clean exit: even a small sale loses 5%+"
      : s.kind === "beyond-cap"
        ? `Room to sell over ${usd(s.okUsd, { compact: true })} at once`
        : s.kind === "room"
          ? `Room to sell ${usd(s.okUsd, { compact: true })} at once${s.multiple && s.multiple >= 1.5 && s.multiple < 100 ? ` (${s.multiple >= 10 ? Math.round(s.multiple) : s.multiple.toFixed(1)}× this)` : ""}`
          : `Only the first ${usd(s.okUsd, { compact: true })} sells cleanly`;
  const tone = s.kind === "none" || s.kind === "partial" ? "var(--color-thin)" : "var(--color-solid)";
  return (
    <p className="mt-1 text-caption" title="Largest single sale that keeps at least 95% of its screen value, measured with live Jupiter quotes">
      <span style={{ color: tone }}>{text}</span> <span className="text-muted">· keeps 95%+</span>{" "}
      <SourceChip id={hr.sourceId} sources={sources} />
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
      `${usd(h.partialExit.outUsd)} · you keep ${pct(Math.min(1, h.partialExit.ratio ?? 0))}`,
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
          ? `more than ${usd(hr.okUsd, { compact: true })} (we stop measuring there)`
          : `between ${usd(hr.okUsd, { compact: true })} and ${usd(hr.failUsd, { compact: true })}`,
      hr.sourceId,
    ]);
    rows.push([
      "Sizes quoted",
      hr.probes.map((p) => `${usd(p.sizeUsd, { compact: true })} → ${p.ratio === null ? "failed" : pct(Math.min(1, p.ratio), 1)}`).join(" · "),
      hr.sourceId,
    ]);
  }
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

function SourcesXray({ report }: { report: Report }) {
  // Collapse repeated endpoints into one line each, keeping every id as an anchor target.
  const groups = new Map<string, Source[]>();
  for (const s of report.sources) {
    const k = `${s.provider}|${s.label}|${s.endpoint}`;
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return (
    <section aria-labelledby="xray" className="mt-16">
      <h2 id="xray" className="font-display text-h2 border-b border-line pb-3">
        Where every number came from
      </h2>
      <p className="mt-3 text-small text-muted max-w-[65ch]">
        Report built {new Date(report.generatedAt).toUTCString()}. Holdings read from{" "}
        {report.holdingsSource === "solana-rpc" ? "Solana RPC" : "the CoinGecko wallet balances endpoint"}. Quotes are
        point-in-time and change with the market.
      </p>
      <ul className="mt-6 divide-y divide-line rounded-card border border-line bg-surface">
        {[...groups.values()].map((list) => (
          <li key={list[0].id} className="px-4 py-3 grid gap-1 sm:grid-cols-[1fr_auto] text-small">
            <div>
              {list.map((s) => (
                <span key={s.id} id={s.id} />
              ))}
              <p className="text-ink">{list[0].label}</p>
              <p className="ledger text-caption text-muted break-all">{list[0].endpoint}</p>
            </div>
            <p className="ledger text-caption text-muted sm:text-right">
              {list.length} call{list.length > 1 ? "s" : ""} · {list[0].fetchedAt.slice(11, 19)} UTC
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
