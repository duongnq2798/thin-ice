import { tokenPlainWords } from "@/lib/amount-quote";
import { cardSafeText } from "@/lib/card";
import type { CardThemeId } from "@/lib/card-themes";
import { USDC } from "@/lib/coingecko";
import { groupAddress, keepText, pct, price, usd } from "@/lib/format";
import { ICE_COPY } from "@/lib/ice";
import { JUPITER_QUOTE_ENDPOINT } from "@/lib/jupiter";
import { isWhaleCandidate, tokenHeadline } from "@/lib/token-math";
import type { TokenReport } from "@/lib/token-report";
import type { Source } from "@/lib/types";
import { scenarioMove } from "@/lib/winter";
import { AmountQuote } from "./amount-quote";
import { IceSlab, STATE_COLOR } from "./ice-slab";
import { SharePanel } from "./share-panel";
import { SourceChip } from "./source-chip";
import { SourcesXray } from "./sources-xray";
import { Untrusted } from "./untrusted";

const sizeLabel = (n: number) => (n >= 1e6 ? `$${n / 1e6}M` : n >= 1e3 ? `$${n / 1e3}k` : `$${n}`);

export function TokenView({ t, theme = "snow" }: { t: TokenReport; theme?: CardThemeId }) {
  const sources = new Map(t.sources.map((s) => [s.id, s]));
  const symbol = cardSafeText(t.symbol, 12);
  const hr = t.headroom;
  const headline = tokenHeadline(symbol, { okUsd: hr.okUsd, capped: hr.capped }, (n) => usd(n, { compact: true }));
  const quotedWhale = t.whale?.holder.address;
  const plain = tokenPlainWords(hr, t.ladder, (n) => usd(n, { compact: true }));
  const priceSource = sources.get(t.priceSourceId) ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {t.dataMode === "dev-keyless" && (
        <p className="ledger mb-6 rounded-card border border-dashed border-line-strong bg-surface px-4 py-3 text-caption text-muted">
          Development mode: keyless GeckoTerminal data. Holders and price history need the CoinGecko API key.
        </p>
      )}

      <section aria-labelledby="summary" className="pt-4">
        <div className="flex items-center gap-3 text-small text-muted mb-3">
          {t.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.logo} alt="" width={28} height={28} referrerPolicy="no-referrer" className="size-7 rounded-full bg-sunk" />
          ) : null}
          <span>
            Token <Untrusted text={t.symbol} max={14} className="font-semibold text-ink" /> · <Untrusted text={t.name} max={32} />
          </span>
        </div>
        <p className="text-small text-muted mb-3">
          Mint <span className="sr-only">{t.mint}</span>
          <span className="ledger text-ink inline-flex flex-wrap gap-x-[0.4em] align-top" aria-hidden="true">
            {groupAddress(t.mint).map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </span>
        </p>
        <h1 id="summary" className="font-display text-h1 text-ink max-w-4xl">
          {headline}
        </h1>
        <p className="mt-4 text-lead text-muted max-w-[62ch]">
          CoinGecko prices {symbol} at <span className="ledger text-ink">{price(t.priceUsd)}</span>{" "}
          <SourceChip id={t.priceSourceId} sources={sources} />. We asked Jupiter what selling $100 up to $1M of it into USDC
          would pay right now.
        </p>

        {plain && (
          <div className="mt-6 max-w-3xl rounded-card border border-line bg-surface px-5 py-4">
            <h2 className="text-small font-medium text-muted">In plain words</h2>
            <p className="mt-1 text-body text-ink">
              {/* Sentence 1 comes from the headroom search, sentence 2 (when present) from the ladder: one tag each. */}
              {plain} <SourceChip id={hr.sourceId} sources={sources} />{" "}
              {!hr.capped && <SourceChip id={t.ladderSourceId} sources={sources} />}
            </p>
          </div>
        )}

        {t.mint !== USDC && (
          <AmountQuote
            mint={t.mint}
            symbol={symbol}
            priceUsd={t.priceUsd}
            decimals={t.decimals}
            priceSource={priceSource}
            jupiterEndpoint={JUPITER_QUOTE_ENDPOINT}
          />
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat
            label="Clean exit, one sale"
            value={hr.okUsd === null ? "None" : `${hr.capped ? "over " : ""}${usd(hr.okUsd, { compact: true })}`}
            sub="largest single sale keeping 95%+"
            chip={<SourceChip id={hr.sourceId} sources={sources} />}
            emphasis
          />
          <Stat
            label="Liquidity across all pools"
            value={usd(t.liquidityUsd, { compact: true })}
            sub={t.volume24hUsd !== null ? `${usd(t.volume24hUsd, { compact: true })} traded in 24 h` : "CoinGecko onchain"}
            chip={<SourceChip id={t.priceSourceId} sources={sources} />}
          />
          <Stat
            label="Holders"
            value={t.holderTrend ? t.holderTrend.now.toLocaleString("en-US") : t.info?.holdersCount != null ? t.info.holdersCount.toLocaleString("en-US") : "n/a"}
            sub={
              t.holderTrend
                ? `${t.holderTrend.changePct >= 0 ? "+" : "−"}${pct(Math.abs(t.holderTrend.changePct), 1)} in ${t.holderTrend.days} days`
                : "no 30-day history"
            }
            chip={<SourceChip id={t.holderTrend?.sourceId ?? t.info?.sourceId} sources={sources} />}
          />
        </div>
      </section>

      {t.warnings.length > 0 && (
        <ul className="mt-6 space-y-1 text-small text-thin">
          {t.warnings.map((w, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden="true">◇</span>
              {w}
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="ladder" className="mt-14">
        <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
          <h2 id="ladder" className="font-display text-h2">
            The depth ladder
          </h2>
          <p className="text-small text-muted hidden sm:block">
            One live quote per size <SourceChip id={t.ladderSourceId} sources={sources} />
          </p>
        </div>
        <p className="mt-3 text-caption text-muted">
          Each row is one sale into USDC. Wider = a bigger sale. Thinner = more of its screen value lost on the way out.
        </p>
        <ol className="mt-1 divide-y divide-line">
          {t.ladder.map((s, i) => (
            <li key={s.sizeUsd} className="floe-in py-5 grid gap-3 md:grid-cols-[8rem_minmax(0,1fr)_15rem] md:items-center" style={{ animationDelay: `${i * 60}ms` }}>
              <p className="ledger text-title text-ink whitespace-nowrap">Sell {sizeLabel(s.sizeUsd)}</p>
              <div>
                <IceSlab state={s.state} ratio={s.ratio} seed={`${t.mint}${s.sizeUsd}`} widthFrac={0.3 + 0.175 * i} className="h-12 w-full" />
                <p className="mt-1 flex items-center gap-2 text-small">
                  <span aria-hidden="true" style={{ color: STATE_COLOR[s.state] }}>
                    {ICE_COPY[s.state].glyph}
                  </span>
                  <span className="font-medium" style={{ color: STATE_COLOR[s.state] }}>
                    {ICE_COPY[s.state].label}
                  </span>
                </p>
              </div>
              <div className="md:text-right">
                <p className="ledger text-title text-ink">
                  {s.status === "no-route" ? "No sell quote" : s.status === "error" ? "Quote failed" : `keeps ${keepText(s.ratio)}`}
                </p>
                <p className="ledger text-caption text-muted">
                  {s.outUsd !== null && s.status === "ok" ? `→ ${usd(s.outUsd)} USDC` : ""}
                  {s.priceImpactPct !== null ? ` · impact ${s.priceImpactPct.toFixed(2)}%` : ""}
                </p>
                {s.route.length > 0 && <p className="text-caption text-muted truncate">via {s.route.slice(0, 3).join(", ")}</p>}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-small text-muted">
          Largest single sale keeping 95%+:{" "}
          <span className="ledger text-ink">
            {hr.okUsd === null
              ? `none: even ${usd(hr.failUsd)} kept less`
              : hr.capped
                ? `at least ${usd(hr.okUsd, { compact: true })} (we stop measuring above that)`
                : `between ${usd(hr.okUsd, { compact: true })} and ${usd(hr.failUsd, { compact: true })}`}
          </span>{" "}
          <SourceChip id={hr.sourceId} sources={sources} />
          <span className="block text-caption">
            Sizes quoted:{" "}
            <span className="ledger">
              {hr.probes.map((p) => `${usd(p.sizeUsd, { compact: true })} → ${p.ratio === null ? "failed" : keepText(p.ratio)}`).join(" · ")}
            </span>
          </span>
        </p>
      </section>

      {t.holders && (
        <section aria-labelledby="whale" className="mt-16">
          <h2 id="whale" className="font-display text-h2 border-b border-line pb-3">
            If the biggest wallet sold
          </h2>
          {t.whale ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div>
                <p className="text-lead text-ink max-w-[52ch]">
                  Wallet #{t.whale.holder.rank} holds <span className="ledger">{t.whale.holder.pct?.toFixed(1) ?? "?"}%</span> of {symbol},
                  worth <span className="ledger">{usd(t.whale.valueUsd, { compact: true })}</span> at the CoinGecko price.
                </p>
                <p className="mt-4 font-display text-h2" style={{ color: t.whale.ratio !== null && t.whale.ratio < 0.5 ? "var(--color-cracking)" : "var(--color-ink)" }}>
                  {t.whale.status === "ok"
                    ? `Selling it all at once would pay ${usd(t.whale.outUsd, { compact: true })}: it keeps ${keepText(t.whale.ratio)}.`
                    : t.whale.status === "no-route"
                      ? "No route could absorb a sale that size."
                      : "The quote failed; refresh to retry."}{" "}
                  <SourceChip id={t.whale.sourceId} sources={sources} />
                </p>
                <p className="mt-4 text-small text-muted max-w-[60ch]">
                  This is a live quote, not a prediction. Big holders are often exchanges, treasuries or locked team wallets, and
                  none would sell this way in one go. It measures how much buying exists today. We skip holders that are
                  programs (pools, vaults, locks) or labelled as LP, lock, vesting or burn.
                </p>
              </div>
              <HoldersTable t={t} quoted={quotedWhale} sources={sources} />
            </div>
          ) : (
            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <p className="text-muted max-w-[60ch]">
                None of the top holders is an ordinary wallet we could quote: they are programs or labelled pools, locks or burns.
              </p>
              <HoldersTable t={t} quoted={null} sources={sources} />
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="facts" className="mt-16 grid gap-10 lg:grid-cols-2">
        <div>
          <h2 id="facts" className="font-display text-h2 border-b border-line pb-3">
            Facts behind it
          </h2>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
            <Fact k="Market price" v={price(t.priceUsd)} src={t.priceSourceId} sources={sources} />
            <Fact k="Market cap" v={usd(t.marketCapUsd, { compact: true })} src={t.priceSourceId} sources={sources} />
            <Fact k="Fully diluted value" v={usd(t.fdvUsd, { compact: true })} src={t.priceSourceId} sources={sources} />
            {t.topPool && (
              <Fact
                k="Main pool"
                v={
                  <span>
                    <Untrusted text={t.topPool.name} max={30} /> on {t.topPool.dex}
                    {t.topPool.createdAt ? ` · since ${t.topPool.createdAt.slice(0, 10)}` : ""}
                  </span>
                }
                src={t.priceSourceId}
                sources={sources}
              />
            )}
            {t.info?.gtScore != null && <Fact k="GT Score" v={`${t.info.gtScore.toFixed(0)} / 100`} src={t.info.sourceId} sources={sources} />}
            {t.info?.top10Pct != null && <Fact k="Top 10 holders own" v={`${t.info.top10Pct.toFixed(1)}%`} src={t.info.sourceId} sources={sources} />}
            {t.info?.mintAuthority != null && <Fact k="Mint authority" v={t.info.mintAuthority ? "Active" : "Revoked"} src={t.info.sourceId} sources={sources} />}
            {t.info?.freezeAuthority != null && <Fact k="Freeze authority" v={t.info.freezeAuthority ? "Active" : "Revoked"} src={t.info.sourceId} sources={sources} />}
          </dl>
        </div>
        {t.beta && !t.isStablecoin && t.beta.source !== "sol" && (
          <div>
            <h2 className="font-display text-h2 border-b border-line pb-3">If winter comes</h2>
            <p className="mt-4 text-ink max-w-[52ch]">
              {t.beta.source === "measured"
                ? `Over the last 30 days, ${symbol} moved about ${t.beta.value.toFixed(2)}× as much as SOL.`
                : `There is too little price history to measure, so we assume ${symbol} moves 1:1 with SOL.`}{" "}
              <SourceChip id={t.beta.sourceId} sources={sources} />
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-4">
              {[0.3, 0.5].map((shock) => (
                <li key={shock} className="rounded-card border border-line bg-surface p-4">
                  <p className="text-small text-muted">If SOL fell {shock * 100}%</p>
                  <p className="ledger mt-1 text-h2 leading-none text-cracking">{(scenarioMove(t.beta!.value, shock) * 100).toFixed(0)}%</p>
                  <p className="mt-1 text-caption text-muted">estimated {symbol} price move</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-caption text-muted">An estimate from past co-movement, not a forecast. Depth usually thins in a selloff too.</p>
          </div>
        )}
      </section>

      <SharePanel kind="token" id={t.mint} initialTheme={theme} shareText={`How thick is the ice under ${symbol}? ${headline}`} />

      <SourcesXray
        sources={t.sources}
        intro={<>Report built {new Date(t.generatedAt).toUTCString()}. Quotes are point-in-time and change with the market.</>}
      />
    </div>
  );
}

function HoldersTable({ t, quoted, sources }: { t: TokenReport; quoted: string | null | undefined; sources: Map<string, Source> }) {
  if (!t.holders) return null;
  return (
    <div className="min-w-0">
      <p className="text-small text-muted">
        Top 10 holders <SourceChip id={t.holders.sourceId} sources={sources} />
        {t.holders.updatedAt ? <span className="ledger"> · updated {t.holders.updatedAt.slice(0, 16).replace("T", " ")} UTC</span> : null}
      </p>
      <ol className="mt-2 divide-y divide-line rounded-card border border-line bg-surface text-small">
        {t.holders.rows.map((h) => {
          const skipped = !isWhaleCandidate(h);
          return (
            <li key={h.address} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-3 px-3 py-2 items-center">
              <span className="ledger text-muted">#{h.rank}</span>
              <span className="min-w-0">
                <a href={`https://solscan.io/account/${h.address}`} target="_blank" rel="noopener noreferrer" className="ledger block break-all text-caption text-ink hover:text-accent">
                  {h.address}
                </a>
                <span className="text-caption text-muted">
                  {h.kind === "program" ? "Program: pool, vault or lock" : "Wallet"}
                  {h.label ? (
                    <>
                      {" · "}
                      <Untrusted text={h.label} max={20} />
                    </>
                  ) : null}
                  {h.address === quoted ? <span className="text-accent"> · quoted above</span> : skipped ? " · skipped" : ""}
                </span>
              </span>
              <span className="ledger text-right text-ink">
                {h.pct !== null ? `${h.pct.toFixed(2)}%` : "n/a"}
                <span className="block text-caption text-muted">{usd(h.valueUsd, { compact: true })}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Stat({ label, value, sub, chip, emphasis }: { label: string; value: string; sub: string; chip?: React.ReactNode; emphasis?: boolean }) {
  return (
    <div className={`rounded-card border p-5 bg-surface ${emphasis ? "border-accent" : "border-line"}`}>
      <p className="text-small text-muted">
        {label} {chip}
      </p>
      <p className="ledger mt-2 text-h2 leading-none text-ink">{value}</p>
      <p className="mt-2 text-caption text-muted">{sub}</p>
    </div>
  );
}

function Fact({ k, v, src, sources }: { k: string; v: React.ReactNode; src: string | null | undefined; sources: Map<string, Source> }) {
  return (
    <div className="contents">
      <dt className="text-muted">{k}</dt>
      <dd className="ledger text-ink">
        {v} <SourceChip id={src} sources={sources} />
      </dd>
    </div>
  );
}

