import Link from "next/link";
import { Suspense } from "react";
import { AddressForm } from "@/components/address-form";
import { HeroConnect } from "@/components/hero-connect";
import { IceField, IceFieldSkeleton } from "@/components/ice-field";
import { IceSlab } from "@/components/ice-slab";
import { LiveField, LiveFieldSkeleton } from "@/components/live-field";
import { ICE_COPY, ICE_THRESHOLDS } from "@/lib/ice";
import type { IceState } from "@/lib/types";

const LEGEND: Array<{ state: IceState; ratio: number; range: string }> = [
  { state: "solid", ratio: 1, range: `keep ≥ ${ICE_THRESHOLDS.solid * 100}%` },
  { state: "firm", ratio: 0.9, range: `${ICE_THRESHOLDS.firm * 100}–${ICE_THRESHOLDS.solid * 100}%` },
  { state: "thin", ratio: 0.65, range: `${ICE_THRESHOLDS.thin * 100}–${ICE_THRESHOLDS.firm * 100}%` },
  { state: "cracking", ratio: 0.2, range: `${ICE_THRESHOLDS.cracking * 100}–${ICE_THRESHOLDS.thin * 100}%` },
  { state: "open-water", ratio: 0, range: `< ${ICE_THRESHOLDS.cracking * 100}% or no buyer` },
];

/** Public token mints, for trying the token page. Data shown for them is live, never stored. */
const EXAMPLE_TOKENS = [
  { symbol: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { symbol: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { symbol: "WIF", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
];

/**
 * Public wallets of organisations, for trying a report without your own address. Labels are Solscan's public
 * account labels (checked 2 Dec 2026), linked so anyone can check them. No numbers here: the report computes them live.
 */
const DEMO_WALLETS = [
  {
    address: "EXJHiMkj6NRFDfhWBMKccHNwdSpCT7tdvQeRf87yHm6T",
    label: "Jupiter Community Cold Wallet",
    shows: "Holds a large share of one token's supply. See what a single exit of all of it would really pay.",
  },
  {
    address: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    label: "Binance 3",
    shows: "An exchange wallet with dozens of tokens. Big wallet: the report takes about 30 seconds.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid gap-10 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12">
        <div>
          <p className="ledger text-caption text-muted">Winter is coming to Solana. How thick is your ice?</p>
          <h1 className="mt-4 font-display text-h1 text-ink">What would your wallet really sell for?</h1>
          <p className="mt-5 text-lead text-muted max-w-[52ch]">
            Your wallet multiplies balance × last price. Thin Ice asks the market instead: a live Jupiter quote to sell
            each token into USDC, next to its CoinGecko market price. The gap is your thin ice.
          </p>
          <div className="mt-8">
            <AddressForm autoFocus />
            <HeroConnect />
            <p className="mt-2 text-small text-muted">
              Read-only: connecting only shares your public address, nothing is signed. About 5 seconds.
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-small text-muted">
              Try a token:
              {EXAMPLE_TOKENS.map((t) => (
                <Link key={t.mint} href={`/t/${t.mint}`} className="ledger rounded-pill border border-line-strong px-3 py-1 text-ink hover:border-accent">
                  {t.symbol}
                </Link>
              ))}
            </p>
            <p className="mt-3 text-small">
              <Link href="/check" className="text-accent underline underline-offset-4">
                Check the ice from a link: Thin Ice as a Solana Blink →
              </Link>
            </p>
          </div>
        </div>
        <Suspense fallback={<IceFieldSkeleton />}>
          <IceField />
        </Suspense>
      </section>

      <section aria-label="Public wallets to try" className="mt-12">
        <p className="text-small text-muted">No wallet to hand? Try a public one:</p>
        <ul className="mt-2 grid gap-3 sm:grid-cols-2">
          {DEMO_WALLETS.map((w) => (
            <li key={w.address} className="rounded-card border border-line bg-surface p-4">
              <Link href={`/w/${w.address}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-accent">
                {w.label}
              </Link>
              <p className="mt-1 text-small text-muted">{w.shows}</p>
              <p className="ledger mt-2 text-caption text-muted break-all">
                {w.address} · label:{" "}
                <a href={`https://solscan.io/account/${w.address}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
                  Solscan ↗
                </a>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="live" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-line pb-3">
          <h2 id="live" className="font-display text-h2">
            The ice right now, floe by floe
          </h2>
          <p className="text-small text-muted">What one $10k sale of each trending token keeps</p>
        </div>
        <p className="mt-3 text-small text-muted max-w-[60ch]">
          Every sheet below is drawn from one live quote, not a mock-up. Open one for its full depth ladder and its biggest
          holder.
        </p>
        <div className="mt-5">
          <Suspense fallback={<LiveFieldSkeleton />}>
            <LiveField />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="legend" className="mt-20">
        <h2 id="legend" className="font-display text-h2">
          How thick is the ice?
        </h2>
        <p className="mt-3 text-muted max-w-[60ch]">
          Each position is drawn as an ice sheet. Its thickness is the share of the screen value a seller would actually
          keep after selling all of it right now.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {LEGEND.map(({ state, ratio, range }) => (
            <li key={state} className="rounded-card border border-line bg-surface p-4">
              <IceSlab state={state} ratio={ratio} seed={state} className="h-12 w-full" />
              <p className="mt-3 font-medium text-ink">
                {ICE_COPY[state].glyph} {ICE_COPY[state].label}
              </p>
              <p className="ledger text-caption text-muted">{range}</p>
              <p className="mt-2 text-small text-muted">{ICE_COPY[state].plain}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 grid gap-8 md:grid-cols-3">
        {[
          ["Two prices, side by side", "CoinGecko's market price says what a token is worth. A Jupiter quote says what someone will pay you for all of it."],
          ["Reasons, with receipts", "Mint and freeze authority, holder concentration, pool age and liquidity. Every flag links to the data behind it."],
          ["Your keys stay yours", "Reports only read public balances. Selling is optional: you sign it in your own wallet, and Thin Ice never holds keys or funds."],
        ].map(([t, d]) => (
          <div key={t}>
            <h3 className="font-display text-title">{t}</h3>
            <p className="mt-2 text-muted">{d}</p>
          </div>
        ))}
      </section>

      <p className="mt-16 text-small text-muted">
        Want the fine print first?{" "}
        <Link href="/limits" className="text-accent underline underline-offset-4">
          What Thin Ice can and can&apos;t tell you
        </Link>
      </p>
    </div>
  );
}
