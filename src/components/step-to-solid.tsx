"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { amount as fmtAmount, groupAddress, pct, usd } from "@/lib/format";
import { buildSellOptions as buildOptions, type SellOption as Option } from "@/lib/sell-options";
import { HoldButton } from "./hold-button";
import { Untrusted } from "./untrusted";
import { isRejection, messageOf, useWallet } from "./wallet";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const POLL_MS = 2_000;
const POLL_GIVE_UP_MS = 120_000;

export interface StepProps {
  owner: string;
  mint: string;
  symbol: string;
  decimals: number;
  amountRaw: string;
  marketValueUsd: number;
  isNativeSol: boolean;
  headroomOkUsd: number | null;
  headroomCapped: boolean;
}

interface Preview {
  outUsdc: number;
  minOutUsdc: number;
  priceImpactPct: number;
  route: string[];
}

interface Built {
  transaction: string;
  lastValidBlockHeight: number;
  inAmountRaw: string;
  outUsdc: number;
  minOutUsdc: number;
}

interface Receipt {
  slot: number;
  blockTime: number | null;
  feeLamports: number;
  soldUi: number | null;
  receivedUsdc: number | null;
}

type Phase =
  | { k: "choose" }
  | { k: "building" }
  | { k: "wallet" }
  | { k: "sent"; sig: string }
  | { k: "done"; sig: string; receipt: Receipt; built: Built; option: Option }
  | { k: "failed"; title: string; hint: string; detail?: string; sig?: string };

export function StepToSolid(p: StepProps) {
  const { address, signAndSend } = useWallet();
  const [open, setOpen] = useState(false);
  const options = useMemo(() => buildOptions(p), [p]);
  const [choice, setChoice] = useState<string>(options[0]?.id ?? "");
  const [quoted, setQuoted] = useState<{ key: string; data: Preview | { error: string } } | null>(null);
  const [phase, setPhase] = useState<Phase>({ k: "choose" });
  const receiptRef = useRef<HTMLHeadingElement>(null);
  const option = options.find((o) => o.id === choice) ?? options[0];

  const quoteKey = option ? `${p.mint}:${option.amountRaw}` : "";
  // A preview belongs to the amount it was asked for; switching amounts shows "asking…" until it arrives.
  const preview = quoted?.key === quoteKey ? quoted.data : null;
  useEffect(() => {
    if (!open || !option || phase.k !== "choose") return;
    const ctrl = new AbortController();
    const key = `${p.mint}:${option.amountRaw}`;
    fetch(`/api/quote?mint=${p.mint}&amountRaw=${option.amountRaw}`, { signal: ctrl.signal })
      .then(async (r) =>
        setQuoted({ key, data: r.ok ? await r.json() : { error: (await r.json().catch(() => ({}))).message ?? "No quote right now." } }),
      )
      .catch(() => {});
    return () => ctrl.abort();
  }, [open, option, p.mint, phase.k]);

  useEffect(() => {
    if (phase.k === "done" || phase.k === "failed") receiptRef.current?.focus();
  }, [phase.k]);

  if (address !== p.owner || p.mint === USDC || !option) return null;

  async function run() {
    if (!option) return;
    setPhase({ k: "building" });
    let built: Built;
    try {
      const r = await fetch("/api/swap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ owner: p.owner, mint: p.mint, amountRaw: option.amountRaw }),
      });
      const j = await r.json();
      if (!r.ok) {
        setPhase({
          k: "failed",
          title: j.error === "simulation-failed" ? "Jupiter's dry run failed" : j.error === "no-route" ? "No route to USDC right now" : "Couldn't prepare the sale",
          hint: "Nothing was sent. Refresh the report (your balance may have changed) and try again, or pick a smaller amount.",
          detail: j.message,
        });
        return;
      }
      built = j;
    } catch {
      setPhase({ k: "failed", title: "Couldn't reach Thin Ice", hint: "Nothing was sent. Check your connection and try again." });
      return;
    }

    setPhase({ k: "wallet" });
    let sig: string;
    try {
      sig = await signAndSend(built.transaction);
    } catch (e) {
      setPhase(
        isRejection(e)
          ? { k: "failed", title: "You cancelled in your wallet", hint: "Nothing was sent." }
          : { k: "failed", title: "Your wallet couldn't send it", hint: "Nothing was confirmed. Try again in a moment.", detail: messageOf(e) },
      );
      return;
    }

    setPhase({ k: "sent", sig });
    const started = Date.now();
    while (Date.now() - started < POLL_GIVE_UP_MS) {
      await new Promise((res) => setTimeout(res, POLL_MS));
      try {
        const r = await fetch(`/api/tx?sig=${sig}&owner=${p.owner}&mint=${p.mint}&lvbh=${built.lastValidBlockHeight}`);
        if (!r.ok) continue;
        const s = await r.json();
        if (s.state === "confirmed") {
          setPhase({ k: "done", sig, receipt: s, built, option });
          return;
        }
        if (s.state === "failed") {
          setPhase({
            k: "failed",
            title: "The swap failed on-chain",
            hint: `Your ${p.symbol} didn't move. The network fee${s.feeLamports ? ` (${(s.feeLamports / 1e9).toFixed(6)} SOL)` : ""} was charged.`,
            detail: s.error,
            sig,
          });
          return;
        }
        if (s.state === "expired") {
          setPhase({ k: "failed", title: "It didn't land in time", hint: "The transaction expired, so nothing changed. Try again.", sig });
          return;
        }
      } catch {
        /* keep polling */
      }
    }
    setPhase({ k: "failed", title: "Still waiting for the network", hint: "We stopped checking. Look it up on the explorer before trying again.", sig });
  }

  const busy = phase.k === "building" || phase.k === "wallet" || phase.k === "sent";
  const keep = preview && "outUsdc" in preview && option.valueUsd > 0 ? preview.outUsdc / option.valueUsd : null;

  return (
    <div className="md:col-span-3">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="text-small font-medium text-accent hover:underline underline-offset-4">
          Step onto solid ground →
        </button>
      ) : (
        <section aria-label={`Sell ${p.symbol} into USDC`} className="rounded-card border border-accent bg-surface p-5">
          {phase.k === "done" ? (
            <ReceiptView phase={phase} p={p} headingRef={receiptRef} />
          ) : phase.k === "failed" ? (
            <div>
              <h3 ref={receiptRef} tabIndex={-1} className="font-display text-title text-cracking outline-none">
                {phase.title}
              </h3>
              <p className="mt-1 text-small text-ink">{phase.hint}</p>
              {phase.detail && <p className="ledger mt-2 text-caption text-muted break-all">{phase.detail}</p>}
              {phase.sig && <ExplorerLinks sig={phase.sig} />}
              <button type="button" onClick={() => setPhase({ k: "choose" })} className="mt-4 h-10 rounded-pill border border-line-strong px-4 text-small">
                Start again
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-title">
                  Move <Untrusted text={p.symbol} max={14} /> into USDC
                </h3>
                <button type="button" onClick={() => setOpen(false)} disabled={busy} className="text-small text-muted hover:text-ink disabled:opacity-50">
                  Close
                </button>
              </div>
              <p className="mt-1 text-small text-muted">
                A Jupiter swap built for your wallet. You approve it in your wallet; Thin Ice never holds your funds.
              </p>

              <fieldset className="mt-4" disabled={busy}>
                <legend className="sr-only">How much to sell</legend>
                <div className="flex flex-wrap gap-2">
                  {options.map((o) => (
                    <label
                      key={o.id}
                      className={`cursor-pointer rounded-pill border px-4 py-2 text-small has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                        o.id === option.id ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-ink"
                      }`}
                    >
                      <input type="radio" name={`amt-${p.mint}`} value={o.id} checked={o.id === option.id} onChange={() => setChoice(o.id)} className="sr-only" />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-4 min-h-12 text-small" aria-live="polite">
                {preview === null ? (
                  <p className="text-muted">Asking Jupiter for a live quote…</p>
                ) : "error" in preview ? (
                  <p className="text-thin">{preview.error}</p>
                ) : (
                  <p className="ledger text-ink">
                    ≈ {usd(preview.outUsdc)} USDC{keep !== null ? ` · you keep ${pct(Math.min(1, keep))} of the screen value` : ""}
                    <br />
                    <span className="text-muted">
                      at least {usd(preview.minOutUsdc)} after {SLIPPAGE_LABEL} slippage · via {preview.route.join(" → ")}
                    </span>
                  </p>
                )}
              </div>

              <div className="mt-4" aria-live="polite">
                {phase.k === "choose" ? (
                  <HoldButton
                    label={`Hold to sell ${option.shortLabel ?? option.label.toLowerCase()}`}
                    disabled={!preview || "error" in preview}
                    onConfirm={() => void run()}
                  />
                ) : (
                  <p className="flex items-center gap-3 text-lead text-ink">
                    <span aria-hidden="true" className="size-2.5 rounded-full bg-accent animate-pulse" />
                    {phase.k === "building" ? "Getting a fresh quote and building the swap…" : phase.k === "wallet" ? "Now approve it in your wallet" : "Sent. Waiting for the network to confirm…"}
                  </p>
                )}
                {phase.k === "sent" && <ExplorerLinks sig={phase.sig} />}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

const SLIPPAGE_LABEL = "1%";

function ReceiptView({
  phase,
  p,
  headingRef,
}: {
  phase: Extract<Phase, { k: "done" }>;
  p: StepProps;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { receipt, built, sig } = phase;
  const sold = receipt.soldUi ?? Number(built.inAmountRaw) / 10 ** p.decimals;
  const when = receipt.blockTime ? new Date(receipt.blockTime * 1000) : null;
  return (
    <div>
      <p className="ledger text-caption" style={{ color: "var(--color-solid)" }}>
        ▰ Confirmed on Solana
      </p>
      <h3 ref={headingRef} tabIndex={-1} className="mt-1 font-display text-h2 outline-none">
        On solid ground
      </h3>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-small">
        <dt className="text-muted">You sold</dt>
        <dd className="ledger text-ink">
          {fmtAmount(sold)} <Untrusted text={p.symbol} max={14} />
        </dd>
        <dt className="text-muted">You received</dt>
        <dd className="ledger text-ink">
          {receipt.receivedUsdc !== null ? `${usd(receipt.receivedUsdc)} USDC` : "see explorer"}{" "}
          <span className="text-muted">(quoted {usd(built.outUsdc)}, minimum {usd(built.minOutUsdc)})</span>
        </dd>
        <dt className="text-muted">Network fee</dt>
        <dd className="ledger text-ink">{(receipt.feeLamports / 1e9).toFixed(6)} SOL</dd>
        <dt className="text-muted">When</dt>
        <dd className="ledger text-ink">
          {when ? `${when.toLocaleString()} your time · ${when.toISOString().slice(11, 19)} UTC` : "time not reported yet"} · slot {receipt.slot.toLocaleString("en-US")}
        </dd>
        <dt className="text-muted">Signature</dt>
        <dd className="ledger text-ink">
          <span className="sr-only">{sig}</span>
          <span aria-hidden="true" className="inline-flex flex-wrap gap-x-[0.4em]">
            {groupAddress(sig).map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </span>
        </dd>
      </dl>
      <ExplorerLinks sig={sig} />
      <p className="mt-4 text-small text-muted">
        Next: <a href="" className="text-accent underline underline-offset-4">refresh the report</a>. Balances can take up to a minute to update.
      </p>
    </div>
  );
}

function ExplorerLinks({ sig }: { sig: string }) {
  return (
    <p className="mt-3 flex flex-wrap gap-4 text-small">
      <a href={`https://solscan.io/tx/${sig}`} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
        View on Solscan ↗
      </a>
      <a href={`https://explorer.solana.com/tx/${sig}`} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-4">
        Solana Explorer ↗
      </a>
    </p>
  );
}
