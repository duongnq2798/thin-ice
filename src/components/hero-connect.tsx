"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWallet } from "./wallet";

/**
 * The one-tap path: connect a wallet and land on your own report. Connecting only shares a public address;
 * nothing is signed. Wallets register in the browser only, so the row keeps its height before they appear (CLS 0).
 */
export function HeroConnect() {
  const { wallets, address, status, error, connect } = useWallet();
  const router = useRouter();
  const [wanted, setWanted] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- wallets only exist in the browser; don't claim "no wallet" before we can know
    setMounted(true);
  }, []);

  useEffect(() => {
    if (wanted && address) router.push(`/w/${address}`);
  }, [wanted, address, router]);

  let content: React.ReactNode = mounted && (
    <span className="text-small text-muted">No wallet extension in this browser: paste any address above, or try a public wallet below.</span>
  );
  if (address) {
    content = (
      <Link href={`/w/${address}`} className="inline-flex h-11 items-center gap-2 rounded-pill border border-accent px-5 text-small font-medium text-accent hover:bg-accent-soft">
        <span aria-hidden="true" className="size-2 rounded-full" style={{ background: "var(--color-solid)" }} />
        See the ice under your wallet →
      </Link>
    );
  } else if (wallets.length > 0) {
    content = (
      <>
        <span className="text-small text-muted">Or connect and see your own:</span>
        {wallets.slice(0, 3).map((w) => (
          <button
            key={w.name}
            type="button"
            disabled={status === "connecting"}
            onClick={() => {
              setWanted(true);
              void connect(w);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-pill border border-line-strong bg-surface px-4 text-small text-ink hover:border-accent disabled:opacity-60"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={w.icon} alt="" width={18} height={18} className="size-[18px]" />
            {status === "connecting" && wanted ? "Check your wallet…" : w.name}
          </button>
        ))}
      </>
    );
  }

  return (
    <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2">
      {content}
      {error && !address && status === "idle" && (
        <p role="status" className="w-full text-caption text-cracking">
          {error}
        </p>
      )}
    </div>
  );
}
