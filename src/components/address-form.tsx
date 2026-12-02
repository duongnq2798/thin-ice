"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function AddressForm({ autoFocus = false, initial = "" }: { autoFocus?: boolean; initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = value.trim();
    if (!ADDRESS_RE.test(a)) {
      setError("That doesn't look like a Solana address. It's 32–44 letters and numbers, like the one in your wallet's Receive screen or a token's page.");
      return;
    }
    setError(null);
    start(() => router.push(`/w/${a}`));
  }

  return (
    <form onSubmit={submit} className="w-full max-w-2xl" noValidate>
      <label htmlFor={id} className="block text-small text-muted mb-2">
        Solana wallet or token address (read-only, nothing to sign)
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id={id}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus={autoFocus}
          spellCheck={false}
          autoComplete="off"
          inputMode="text"
          placeholder="Paste a wallet or token address…"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          className="ledger w-full sm:flex-1 min-w-0 h-14 shrink-0 rounded-pill border border-line-strong bg-surface px-5 text-small sm:text-body text-ink placeholder:text-muted focus:border-accent"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-14 rounded-pill bg-accent px-7 text-body font-medium text-accent-ink transition-transform active:scale-[0.98] disabled:opacity-70"
        >
          {pending ? "Measuring the ice…" : "Check the ice"}
        </button>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-3 text-small text-cracking flex gap-2">
          <span aria-hidden="true">✕</span>
          {error}
        </p>
      )}
    </form>
  );
}
