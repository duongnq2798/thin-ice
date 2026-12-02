import Link from "next/link";

/** Not dismissible. States where the numbers come from and links to where the guarantee stops. */
export function ProofLine() {
  return (
    <div className="border-b border-line bg-surface">
      <p className="ledger mx-auto max-w-6xl px-4 sm:px-6 h-7 flex items-center text-caption text-muted overflow-hidden whitespace-nowrap">
        <span className="hidden sm:inline">
          Market prices: CoinGecko API · Sell prices: live Jupiter quotes · Read-only, never custodial ·{" "}
        </span>
        <span className="sm:hidden truncate">CoinGecko · Jupiter · read-only ·</span>
        <Link href="/limits" className="ml-auto sm:ml-1 shrink-0 text-accent underline underline-offset-2">
          Limits →
        </Link>
      </p>
    </div>
  );
}
