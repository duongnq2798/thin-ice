/**
 * "Where do I find an address?": opens in place under the address box. Native <details>, so it works with the
 * keyboard and screen readers and needs no script.
 */
export function AddressHelp({ className = "" }: { className?: string }) {
  return (
    <details className={`group max-w-2xl text-small ${className}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-accent underline underline-offset-4 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="ledger inline-block w-3 no-underline group-open:rotate-45 transition-transform">
          +
        </span>
        Where do I find an address?
      </summary>
      <div className="mt-2 space-y-2 rounded-card border border-line bg-surface p-4 text-muted">
        <p>
          An address is a long code of letters and numbers (32–44 characters). In most wallet apps, tap{" "}
          <span className="text-ink">Receive</span> and copy it.
        </p>
        <p>
          It&apos;s public, like an account number for receiving: anyone with it can see the balances, but nobody can
          move funds with it.
        </p>
        <p>
          If your coins are on an exchange like Coinbase or Binance, there is no address to check here: try the
          coin&apos;s name instead.
        </p>
        <p>Don&apos;t have a wallet? You don&apos;t need one: try a coin or a public wallet below.</p>
      </div>
    </details>
  );
}
