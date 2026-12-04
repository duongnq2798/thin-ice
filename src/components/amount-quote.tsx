"use client";

import { useEffect, useId, useRef, useState } from "react";
import { amountRequest, describeQuote, parseAmount, type AmountMode } from "@/lib/amount-quote";
import { amount as fmtAmount, usd } from "@/lib/format";
import type { Source } from "@/lib/types";
import { SourceChip } from "./source-chip";

/** Wait this long after the last keystroke before asking Jupiter: one quote per amount, never one per key. */
const DEBOUNCE_MS = 700;
const QUOTE_ANCHOR = "amount-quote-source";

interface Ask {
  key: string;
  mode: AmountMode;
  amountRaw: string;
  screenUsd: number | null;
  tokens: number;
}

interface QuoteOk {
  outUsdc: number;
  minOutUsdc: number;
  priceImpactPct: number;
  route: string[];
  quotedAt: string;
}

type Answer = { key: string } & ({ k: "loading" } | { k: "ok"; ask: Ask; q: QuoteOk } | { k: "no-route" } | { k: "failed" });

/**
 * "How much do you hold?": one live Jupiter quote (through /api/quote) for exactly the amount the reader types.
 * No model and no interpolation: if the quote fails, the box says so and shows no number.
 */
export function AmountQuote({
  mint,
  symbol,
  priceUsd,
  decimals,
  priceSource,
  jupiterEndpoint,
}: {
  mint: string;
  /** Display-safe symbol (already cleaned and truncated). */
  symbol: string;
  priceUsd: number | null;
  decimals: number;
  priceSource: Source | null;
  jupiterEndpoint: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const [mode, setMode] = useState<AmountMode>("usd");
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<Ask | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [retry, setRetry] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const parsed = parseAmount(text);
  const req = parsed.ok ? amountRequest(mode, parsed.decimal, priceUsd, decimals) : null;
  const ask: Ask | null = req?.ok ? { key: `${mode}:${req.amountRaw}`, mode, amountRaw: req.amountRaw, screenUsd: req.screenUsd, tokens: req.tokens } : null;
  const askKey = ask?.key ?? null;
  const latestAsk = useRef<Ask | null>(null);
  useEffect(() => {
    latestAsk.current = ask;
  });

  // Debounce: only the amount still standing after a pause is asked for, and the same amount is not asked twice.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!askKey) return;
    timer.current = setTimeout(() => {
      const a = latestAsk.current;
      if (a) setAsked((prev) => (prev?.key === a.key ? prev : a));
    }, DEBOUNCE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [askKey]);

  // One request per asked amount; a newer ask aborts the older one.
  useEffect(() => {
    if (!asked) return;
    const ctrl = new AbortController();
    const key = asked.key;
    // "loading" is set from a timer (not during render); a reply that lands first must win, so the loading state
    // never replaces the finished answer (background tabs can delay this timer by up to a second).
    let done = false;
    const tick = setTimeout(() => {
      if (!done) setAnswer({ key, k: "loading" });
    }, 0);
    fetch(`/api/quote?mint=${encodeURIComponent(mint)}&amountRaw=${asked.amountRaw}`, { signal: ctrl.signal, cache: "no-store" })
      .then(async (r) => {
        if (ctrl.signal.aborted) return;
        if (r.ok) {
          const q = (await r.json()) as QuoteOk;
          if (!Number.isFinite(q.outUsdc)) throw new Error("bad reply");
          done = true;
          setAnswer({ key, k: "ok", ask: asked, q });
        } else {
          done = true;
          setAnswer({ key, k: r.status === 422 ? "no-route" : "failed" });
        }
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        done = true;
        setAnswer({ key, k: "failed" });
      });
    return () => {
      clearTimeout(tick);
      ctrl.abort();
    };
  }, [asked, mint, retry]);

  function askNow() {
    if (!ask) return;
    if (timer.current) clearTimeout(timer.current);
    if (asked?.key === ask.key) setRetry((n) => n + 1);
    else setAsked(ask);
  }

  const current = answer && answer.key === askKey ? answer : null;
  // A previous result stays, dimmed, while the next amount is pending; nothing shows once the box is cleared or invalid.
  const shown = askKey ? (current ?? (answer?.k === "ok" ? answer : null)) : null;
  const pending = !!askKey && !current;
  const hint = inputHint(parsed, req, mode, symbol);

  return (
    <section aria-labelledby={`${inputId}-h`} className="mt-8 max-w-3xl rounded-card border border-accent bg-surface p-4 sm:p-5">
      <h2 id={`${inputId}-h`} className="text-title font-display text-ink">
        How much do you hold?
      </h2>
      <p className="mt-1 text-small text-muted">Type an amount and Thin Ice asks the market for one live sell price for exactly that much.</p>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          askNow();
        }}
      >
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Amount in</legend>
          {(["usd", "token"] as const).map((m) => (
            <label
              key={m}
              className={`inline-flex h-10 cursor-pointer items-center rounded-pill border px-4 text-small has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                mode === m ? "border-accent bg-accent-soft text-ink font-medium" : "border-line-strong text-muted hover:border-accent"
              }`}
            >
              <input type="radio" name={`${inputId}-mode`} value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only" />
              {m === "usd" ? "Dollars" : <bdi className="ledger">{symbol}</bdi>}
            </label>
          ))}
        </fieldset>

        <label htmlFor={inputId} className="mt-3 block text-small text-ink">
          {mode === "usd" ? (
            <>Dollar amount to sell</>
          ) : (
            <>
              Number of <bdi className="ledger">{symbol}</bdi> to sell
            </>
          )}
        </label>
        <div className="mt-1 flex gap-2">
          <div className="relative min-w-0 flex-1">
            {mode === "usd" && (
              <span aria-hidden="true" className="ledger pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-body text-muted">
                $
              </span>
            )}
            <input
              id={inputId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="go"
              placeholder={mode === "usd" ? "300" : "1,000,000"}
              maxLength={40}
              aria-describedby={hintId}
              aria-invalid={hint.invalid || undefined}
              className={`ledger h-12 w-full rounded-pill border border-line-strong bg-surface pr-4 text-body text-ink placeholder:text-muted focus:border-accent ${mode === "usd" ? "pl-8" : "pl-4"}`}
            />
          </div>
          <button type="submit" disabled={!ask} className="h-12 shrink-0 rounded-pill bg-accent px-5 text-small font-medium text-accent-ink disabled:opacity-50">
            Get quote
          </button>
        </div>
        <p id={hintId} className={`mt-2 text-caption ${hint.invalid ? "text-cracking" : "text-muted"}`}>
          {hint.text}
          {!hint.invalid && priceUsd !== null && priceUsd > 0 && priceSource && (
            <>
              {" "}
              <SourceChip id={priceSource.id} sources={{ [priceSource.id]: priceSource }} />
            </>
          )}
        </p>
      </form>

      <div role="status" aria-live="polite" aria-atomic="true" aria-busy={pending || undefined} className="mt-3 min-h-[3.5rem]">
        {current?.k === "loading" ? (
          <p className="text-small text-muted">Asking Jupiter for a live quote…</p>
        ) : current?.k === "no-route" ? (
          <p className="text-small text-ink">Jupiter found no way to sell this amount into USDC right now, so there is no price to show.</p>
        ) : current?.k === "failed" ? (
          <p className="text-small text-ink">
            The live quote didn&apos;t come back, so there is no number to show.{" "}
            <button type="button" onClick={askNow} className="underline decoration-dotted underline-offset-4 hover:text-accent">
              Try again
            </button>
          </p>
        ) : shown?.k === "ok" ? (
          <QuoteResult ask={shown.ask} q={shown.q} symbol={symbol} stale={pending} jupiterEndpoint={jupiterEndpoint} />
        ) : null}
      </div>
    </section>
  );
}

function QuoteResult({ ask, q, symbol, stale, jupiterEndpoint }: { ask: Ask; q: QuoteOk; symbol: string; stale: boolean; jupiterEndpoint: string }) {
  const d = describeQuote({ mode: ask.mode, symbol, screenUsd: ask.screenUsd, tokens: ask.tokens, outUsdc: q.outUsdc });
  const time = `${q.quotedAt.slice(11, 19)} UTC`;
  const source: Source = {
    id: QUOTE_ANCHOR,
    provider: "jupiter",
    label: "Jupiter · live quote for the amount you typed → USDC",
    endpoint: `${jupiterEndpoint} (through Thin Ice's /api/quote)`,
    fetchedAt: q.quotedAt,
  };
  return (
    <div className={stale ? "opacity-50" : undefined}>
      <p className="ledger text-title text-ink">
        {d.headline} <SourceChip id={source.id} sources={{ [source.id]: source }} />
      </p>
      <p className="mt-1 text-small text-muted">
        {d.worth ? `${d.worth} ` : ""}
        {d.gap ? `${d.gap} ` : ""}
        Live Jupiter quote, {time}. Nothing was sold.
      </p>
      <details id={QUOTE_ANCHOR} className="mt-2 text-caption text-muted">
        <summary className="cursor-pointer hover:text-accent">Quote details</summary>
        <dl className="ledger mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt>Sell</dt>
          <dd className="text-ink">
            {fmtAmount(ask.tokens)} <bdi>{symbol}</bdi> → USDC (raw amount {ask.amountRaw})
          </dd>
          <dt>Quote pays</dt>
          <dd className="text-ink">{usd(q.outUsdc)} USDC</dd>
          <dt>At least</dt>
          <dd className="text-ink">{usd(q.minOutUsdc)} USDC after 1% slippage allowance</dd>
          <dt>Price moved</dt>
          <dd className="text-ink">{Number.isFinite(q.priceImpactPct) ? `${q.priceImpactPct.toFixed(2)}% (price impact)` : "n/a"}</dd>
          {q.route.length > 0 && (
            <>
              <dt>Via</dt>
              <dd className="text-ink">{q.route.slice(0, 4).join(", ")}</dd>
            </>
          )}
          <dt>Source</dt>
          <dd className="break-all">
            {source.endpoint} · {q.quotedAt}
          </dd>
        </dl>
      </details>
    </div>
  );
}

function inputHint(
  parsed: ReturnType<typeof parseAmount>,
  req: ReturnType<typeof amountRequest> | null,
  mode: AmountMode,
  symbol: string,
): { text: string; invalid: boolean } {
  if (!parsed.ok) {
    if (parsed.reason === "empty")
      return { text: mode === "usd" ? "Dollars are turned into tokens at the CoinGecko price." : `A number of ${symbol}, not dollars. Its dollar value uses the CoinGecko price.`, invalid: false };
    if (parsed.reason === "zero") return { text: "Type an amount above zero.", invalid: true };
    return { text: "Type a plain number, like 300 or 1,250.50, with a dot for decimals (1.5, not 1,5).", invalid: true };
  }
  if (req && !req.ok) {
    if (req.reason === "no-price") return { text: `CoinGecko has no price for ${symbol}, so dollars can't be turned into tokens. Switch to a ${symbol} amount.`, invalid: true };
    if (req.reason === "too-small") return { text: `That is less than the smallest unit of ${symbol}.`, invalid: true };
    return { text: "That amount is too large to quote.", invalid: true };
  }
  return mode === "usd" ? { text: "Dollars are turned into tokens at the CoinGecko price.", invalid: false } : { text: `A number of ${symbol}, not dollars. Its dollar value uses the CoinGecko price.`, invalid: false };
}
