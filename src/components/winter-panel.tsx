"use client";

import { useId, useState } from "react";
import { missingText, usd } from "@/lib/format";
import type { Beta, Source } from "@/lib/types";
import { BETA_CAP, scenarioMove, WINTER_SHOCKS, winterTotals } from "@/lib/winter";
import { SourceChip } from "./source-chip";
import { Untrusted } from "./untrusted";

export interface WinterRow {
  mint: string;
  symbol: string;
  marketValueUsd: number | null;
  exitRatio: number | null;
  beta: Beta | null;
}

interface Props {
  rows: WinterRow[];
  todayScreen: number;
  todayExit: number;
  sources: Record<string, Source>;
  solHistorySourceId: string | null;
}

const BETA_WORDS: Record<Beta["source"], string> = {
  sol: "is SOL",
  stablecoin: "stablecoin, held at today's price",
  measured: "",
  assumed: "too little history: assumed 1:1",
};

export function WinterPanel({ rows, todayScreen, todayExit, sources, solHistorySourceId }: Props) {
  const [shock, setShock] = useState<number>(WINTER_SHOCKS[0]);
  const groupId = useId();
  const { screen, exit } = winterTotals(rows, shock);
  const lostVsToday = Math.max(0, todayExit - exit);
  const shown = [...rows]
    .filter((r) => r.marketValueUsd !== null)
    .sort((a, b) => (b.marketValueUsd ?? 0) - (a.marketValueUsd ?? 0))
    .slice(0, 6);

  return (
    <section aria-labelledby="winter" className="mt-14 rounded-card border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="winter" className="font-display text-h2">
            If winter comes
          </h2>
          <p className="mt-2 text-small text-muted max-w-[60ch]">
            If SOL fell, and each token moved the way it has against SOL over the last 30 days.
          </p>
        </div>
        <div role="group" aria-labelledby={`${groupId}-label`} className="flex rounded-pill border border-line-strong p-1">
          <span id={`${groupId}-label`} className="sr-only">
            SOL price drop
          </span>
          {WINTER_SHOCKS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={shock === s}
              onClick={() => setShock(s)}
              className={`ledger h-10 rounded-pill px-4 text-small transition-colors ${
                shock === s ? "bg-accent text-accent-ink" : "text-ink hover:bg-sunk"
              }`}
            >
              SOL −{Math.round(s * 100)}%
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2" aria-live="polite">
        <div>
          <p className="text-small text-muted">On screen</p>
          <p className="ledger mt-1 text-title text-ink">
            {usd(todayScreen)} <span aria-hidden="true">→</span>
            <span className="sr-only">would become</span> {usd(screen)}
          </p>
        </div>
        <div>
          <p className="text-small text-muted">If you then sold everything</p>
          <p className="ledger mt-1 text-title text-ink">
            {usd(todayExit)} <span aria-hidden="true">→</span>
            <span className="sr-only">would become</span>{" "}
            <span style={{ color: "var(--color-cracking)" }}>{usd(exit)}</span>
          </p>
          <p className="ledger mt-1 text-caption text-muted">
            The sell-everything value falls by {usd(lostVsToday)} ({missingText(todayExit > 0 ? lostVsToday / todayExit : 0)})
          </p>
        </div>
      </div>

      <ul className="mt-6 divide-y divide-line border-t border-line">
        {shown.map((r) => {
          const b = r.beta;
          const move = scenarioMove(b?.value ?? 1, shock);
          return (
            <li key={r.mint} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 py-3 text-small">
              <p className="min-w-0 truncate">
                <Untrusted text={r.symbol} max={14} className="font-semibold text-ink" />{" "}
                <span className="text-muted">
                  ·{" "}
                  {b?.source === "measured" ? (
                    <>
                      moves {b.value.toFixed(2)}× SOL{b.raw !== null && b.raw > BETA_CAP ? ` (measured ${b.raw.toFixed(1)}×, capped at ${BETA_CAP}×)` : ""}
                      {b.raw !== null && b.raw < 0 ? " (measured below 0, floored)" : ""}
                    </>
                  ) : (
                    BETA_WORDS[b?.source ?? "assumed"]
                  )}
                </span>{" "}
                <SourceChip id={b?.source === "measured" ? b.sourceId : b?.source === "sol" ? solHistorySourceId : null} sources={sources} />
              </p>
              <p className="ledger text-right text-ink">
                {usd(r.marketValueUsd)} <span aria-hidden="true">→</span>
                <span className="sr-only">becomes</span> {usd((r.marketValueUsd ?? 0) * (1 + move))}
              </p>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-caption text-muted max-w-[70ch]">
        A Thin Ice estimate, not a forecast. Sensitivity is the slope of 4-hour token returns (CoinGecko onchain OHLCV)
        against hourly SOL prices (CoinGecko market chart) over 30 days, kept between 0 and {BETA_CAP}. It assumes the
        share you could sell for today stays the same; in a real winter, liquidity usually gets thinner too.
      </p>
    </section>
  );
}
