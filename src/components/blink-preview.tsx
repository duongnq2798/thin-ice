"use client";

import { useEffect, useId, useState } from "react";
import { useWallet } from "./wallet";

/**
 * Renders Thin Ice's Solana Action the way a Blink client does: GET the action, show its card,
 * POST a button with the reader's account, then show the inline next action. It calls the same public
 * endpoints any client would, so what you see here is what the Action returns.
 */

interface Param {
  name: string;
  label: string;
}
interface Linked {
  type: string;
  label: string;
  href: string;
  parameters?: Param[];
}
interface ActionCard {
  icon: string;
  title: string;
  description: string;
  label: string;
  links?: { actions: Linked[] };
}

type State = { status: "loading" } | { status: "ready"; card: ActionCard } | { status: "error"; message: string };

export function BlinkPreview({ endpoint }: { endpoint: string }) {
  const { address } = useWallet();
  const [state, setState] = useState<State>({ status: "loading" });
  const [busy, setBusy] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const id = useId();

  useEffect(() => {
    fetch(endpoint)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((card: ActionCard) => setState({ status: "ready", card }))
      .catch(() => setState({ status: "error", message: "The action didn't load. Try again in a minute." }));
  }, [endpoint]);

  async function press(a: Linked) {
    setNote(null);
    let href = a.href;
    for (const p of a.parameters ?? []) {
      const v = (values[p.name] ?? "").trim();
      if (!v) {
        setNote(`Fill in "${p.label}" first.`);
        return;
      }
      href = href.replace(`{${p.name}}`, encodeURIComponent(v));
    }
    if (href.includes("target=me") && !address) {
      setNote("Connect a wallet at the top of the page first: a Blink client sends your public address as the account.");
      return;
    }
    setBusy(a.label);
    try {
      const res = await fetch(href, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ account: address ?? "11111111111111111111111111111111" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.message ?? "The action failed.");
      if (body.type === "external-link" && typeof body.externalLink === "string") {
        window.location.assign(body.externalLink);
        return;
      }
      const next = body?.links?.next;
      if (next?.type === "inline" && next.action) setState({ status: "ready", card: next.action });
    } catch (e) {
      setNote(e instanceof Error ? e.message : "The action failed.");
    } finally {
      setBusy(null);
    }
  }

  if (state.status === "loading") return <div className="skeleton aspect-square w-full max-w-md rounded-card" aria-busy="true" />;
  if (state.status === "error") return <p className="text-small text-cracking">{state.message}</p>;
  const { card } = state;
  const buttons = card.links?.actions ?? [];
  return (
    <article className="w-full max-w-md overflow-hidden rounded-card border border-line-strong bg-surface shadow-sm" aria-busy={busy !== null}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={card.icon} alt="" className="block w-full bg-sunk" />
      <div className="p-4">
        <p className="ledger text-caption text-muted">thin-ice-phi.vercel.app · Solana Action</p>
        <h3 className="mt-1 font-medium text-ink">{card.title}</h3>
        <p className="mt-1 text-small text-muted break-words">{card.description}</p>
        <div className="mt-4 grid gap-2">
          {buttons.map((a) =>
            a.parameters?.length ? (
              <div key={a.label + a.href} className="flex gap-2">
                {a.parameters.map((p) => (
                  <input
                    key={p.name}
                    id={`${id}-${p.name}`}
                    aria-label={p.label}
                    placeholder={p.label}
                    value={values[p.name] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [p.name]: e.target.value }))}
                    spellCheck={false}
                    className="ledger h-11 min-w-0 flex-1 rounded-pill border border-line-strong bg-surface px-4 text-small"
                  />
                ))}
                <button type="button" disabled={busy !== null} onClick={() => void press(a)} className="h-11 rounded-pill bg-accent px-4 text-small font-medium text-accent-ink disabled:opacity-60">
                  {busy === a.label ? "Measuring…" : a.label}
                </button>
              </div>
            ) : (
              <button
                key={a.label + a.href}
                type="button"
                disabled={busy !== null}
                onClick={() => void press(a)}
                className="h-11 rounded-pill border border-line-strong px-4 text-small font-medium text-ink hover:border-accent disabled:opacity-60"
              >
                {busy === a.label ? "Measuring the ice…" : a.label}
              </button>
            ),
          )}
        </div>
        {note && (
          <p role="status" className="mt-3 text-caption text-thin">
            {note}
          </p>
        )}
      </div>
    </article>
  );
}
