"use client";

import Link from "next/link";
import { useWallet } from "./wallet";

/** Tells the reader whether they can act on this report, and how. Acting needs the report's own wallet. */
export function OwnerBanner({ owner }: { owner: string }) {
  const { address, wallets, connect, status } = useWallet();
  if (address === owner) {
    return (
      <p className="mt-6 rounded-card border border-accent bg-accent-soft px-4 py-3 text-small text-ink">
        <span aria-hidden="true">▰ </span>This is your connected wallet. Positions below that have a sell quote show a swap option into
        USDC (a dollar coin). Nothing is swapped unless you approve it in your wallet.
      </p>
    );
  }
  if (address) {
    return (
      <p className="mt-6 rounded-card border border-line bg-surface px-4 py-3 text-small text-muted">
        You&apos;re connected with a different wallet, so this report is read-only.{" "}
        <Link href={`/w/${address}`} className="text-accent underline underline-offset-4">
          Open your wallet&apos;s report
        </Link>
      </p>
    );
  }
  // No wallet app in this browser: there is nothing to press, so say nothing (the report itself needs no wallet).
  if (wallets.length === 0) return null;
  return (
    <p className="mt-6 rounded-card border border-dashed border-line-strong px-4 py-3 text-small text-muted">
      Is this your wallet?{" "}
      <button
        type="button"
        onClick={() => void connect(wallets[0])}
        disabled={status === "connecting"}
        className="text-accent underline underline-offset-4"
      >
        Connect {wallets.length === 1 ? wallets[0].name : "your wallet"}
      </button>{" "}
      to see swap options. Nothing is swapped unless you approve it in your wallet; reading this report never needs a signature.
    </p>
  );
}
