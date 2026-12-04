"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { mintTag, normalizeQuery, type SearchHit } from "@/lib/search";
import { Untrusted } from "./untrusted";

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_RE = /^0x[0-9a-fA-F]{40}$/;
/** Long unbroken base58 text is a half-pasted address, not a name: don't search for it. */
const PARTIAL_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{20,}$/;

interface SearchSource {
  provider: string;
  label: string;
  fetchedAt: string;
}
interface Results {
  query: string;
  hits: SearchHit[];
  source: SearchSource | null;
  failed: boolean;
}

const searchable = (v: string): string | null => {
  const t = v.trim();
  if (ADDRESS_RE.test(t) || EVM_RE.test(t) || PARTIAL_ADDRESS_RE.test(t)) return null;
  return normalizeQuery(t);
};

const noop = () => () => {};
const canReadClipboard = () => typeof navigator !== "undefined" && !!navigator.clipboard?.readText && window.isSecureContext;

/** Search runs on our server (/api/search → CoinGecko), so the API key never reaches this page. */
async function fetchHits(q: string, signal?: AbortSignal): Promise<Results> {
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal });
    const body = (await res.json()) as { hits?: SearchHit[]; source?: SearchSource | null };
    return { query: q, hits: res.ok ? (body.hits ?? []) : [], source: body.source ?? null, failed: !res.ok };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    return { query: q, hits: [], source: null, failed: true };
  }
}

export function AddressForm({ autoFocus = false, initial = "" }: { autoFocus?: boolean; initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [pending, start] = useTransition();
  const canPaste = useSyncExternalStore(noop, canReadClipboard, () => false);
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Focus the box on load without scrolling to it: on a phone the live field sits above it and must stay in view.
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const query = searchable(value);
  // Suggestions start at 3 letters or digits (a submit still searches 2), so typing "bonk" asks once or twice, not per key.
  const suggestQuery = query && query.replace(/[^\p{L}\p{N}]/gu, "").length >= 3 ? query : null;
  const [searching, setSearching] = useState(false);

  // Suggestions while typing a name, after a short pause. Results are only shown for the text they answer.
  useEffect(() => {
    if (!suggestQuery) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetchHits(suggestQuery, ctrl.signal).then(setResults, () => {});
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [suggestQuery]);

  const shown = query && results?.query === query ? results : null;

  function focusOption(i: number) {
    const links = listRef.current?.querySelectorAll<HTMLAnchorElement>("a");
    if (!links?.length) return;
    links[Math.max(0, Math.min(links.length - 1, i))].focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = value.trim();
    if (ADDRESS_RE.test(a)) {
      setError(null);
      start(() => router.push(`/w/${a}`));
      return;
    }
    if (EVM_RE.test(a)) {
      setError("That's an Ethereum-style address (it starts with 0x). Thin Ice reads Solana only: Solana addresses are 32–44 letters and numbers, with no 0x.");
      return;
    }
    if (query) {
      if (searching) return;
      // A failed background search is retried on Enter instead of being shown again.
      let r: Results;
      if (shown && !shown.failed) r = shown;
      else {
        setSearching(true);
        try {
          r = await fetchHits(query);
        } finally {
          setSearching(false);
        }
        // The box changed while we waited: this answer is for old text, so don't act on it.
        if (searchable(inputRef.current?.value ?? "") !== query) return;
      }
      setResults(r);
      // Go straight to a single hit only when CoinGecko lists it; an unlisted one shows the list and the name warning.
      if (r.hits.length === 1 && r.hits[0].listed) {
        setError(null);
        start(() => router.push(`/t/${r.hits[0].mint}`));
      } else if (r.hits.length > 0) {
        setError(null);
        requestAnimationFrame(() => focusOption(0));
      } else {
        setError(
          r.failed
            ? "The name search isn't answering right now. Paste the coin's or wallet's address instead, or try a coin below."
            : "No Solana coin by that name turned up. Check the spelling, or paste its address.",
        );
      }
      return;
    }
    setError("That doesn't look like a Solana address or a coin name. An address is 32–44 letters and numbers, like the one on your wallet's Receive screen.");
  }

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setValue(text.slice(0, 200));
        setError(null);
      }
      inputRef.current?.focus();
    } catch {
      setError("Couldn't read the clipboard. Paste into the box yourself (press and hold it, or Ctrl+V / Cmd+V).");
    }
  }

  const hasHits = !!shown && shown.hits.length > 0;
  const describedBy = [error ? `${id}-err` : null, hasHits ? `${id}-hits-note` : null].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={submit} className="w-full max-w-2xl" noValidate>
      <label htmlFor={id} className="block text-small text-muted mb-2">
        Solana wallet address, token address, or a coin&apos;s name (read-only, nothing to sign)
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative w-full sm:flex-1 min-w-0">
          <input
            ref={inputRef}
            id={id}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && shown?.hits.length) {
                e.preventDefault();
                focusOption(0);
              }
            }}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            inputMode="text"
            enterKeyHint="go"
            placeholder="Address or name"
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`ledger w-full h-14 shrink-0 rounded-pill border border-line-strong bg-surface pl-5 text-small sm:text-body text-ink placeholder:text-muted focus:border-accent ${canPaste ? "pr-24" : "pr-5"}`}
          />
          {canPaste && (
            <button
              type="button"
              onClick={() => void paste()}
              className="absolute right-2 top-1/2 h-10 -translate-y-1/2 rounded-pill border border-line-strong bg-surface px-4 text-small text-ink hover:border-accent"
            >
              Paste
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={pending || searching}
          className="h-14 rounded-pill bg-accent px-7 text-body font-medium text-accent-ink transition-transform active:scale-[0.98] disabled:opacity-70"
        >
          {pending ? "Measuring the ice…" : searching ? "Searching…" : "Check the ice"}
        </button>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {shown
          ? shown.failed
            ? "Name search isn't answering right now."
            : shown.hits.length === 1
              ? "1 matching Solana coin."
              : shown.hits.length
                ? `${shown.hits.length} matching Solana coins.`
                : "No matching Solana coins."
          : ""}
      </p>
      {shown && shown.hits.length > 0 && (
        <div className="mt-2 rounded-card border border-line bg-surface p-2">
          <ul
            ref={listRef}
            aria-label="Matching Solana coins"
            onKeyDown={(e) => {
              const links = [...(listRef.current?.querySelectorAll("a") ?? [])];
              const i = links.indexOf(document.activeElement as HTMLAnchorElement);
              if (e.key === "ArrowDown") {
                e.preventDefault();
                focusOption(i + 1);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (i <= 0) inputRef.current?.focus();
                else focusOption(i - 1);
              } else if (e.key === "Escape") {
                setResults(null);
                inputRef.current?.focus();
              }
            }}
          >
            {shown.hits.map((h) => (
              <li key={h.mint}>
                <Link
                  href={`/t/${h.mint}`}
                  className="flex items-baseline gap-3 rounded-xl px-3 py-2 hover:bg-sunk focus-visible:bg-sunk"
                >
                  <span className="min-w-0 flex-1 truncate">
                    <Untrusted text={h.name} max={28} className="text-small text-ink" />{" "}
                    <Untrusted text={h.symbol} max={12} className="text-caption text-muted" />
                  </span>
                  {/* Outside the truncating span, so a long name can never push the real address tag out of view. */}
                  <span className="shrink-0 rounded border border-line px-1 font-mono text-caption text-ink" title={h.mint}>
                    <span className="sr-only">address starts </span>
                    {mintTag(h.mint)}…
                  </span>
                  {h.listed && <span className="shrink-0 text-caption text-muted">Listed on CoinGecko</span>}
                </Link>
              </li>
            ))}
          </ul>
          <p id={`${id}-hits-note`} className="px-3 pb-1 pt-2 text-caption text-muted">
            Solana coins only, those listed on CoinGecko first. Anyone can give a coin any name: the 4 characters after
            each name are the start of its unique address.
            {shown.source && <span className="ledger block pt-1">Source: {shown.source.label}</span>}
          </p>
        </div>
      )}

      {error && (
        <p id={`${id}-err`} role="alert" className="mt-3 text-small text-cracking flex gap-2">
          <span aria-hidden="true">✕</span>
          {error}
        </p>
      )}
    </form>
  );
}
