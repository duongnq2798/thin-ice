import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ReportView } from "@/components/report-view";
import { cardTheme, shareUrls } from "@/lib/card-themes";
import { buildReport, ReportError } from "@/lib/report";
import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { isMintAccount } from "@/lib/token-report";

const nftParam = (v: string | string[] | undefined) => (typeof v === "string" && isValidSolanaAddress(v) ? v : null);

export async function generateMetadata({ params, searchParams }: PageProps<"/w/[address]">): Promise<Metadata> {
  const address = decodeURIComponent((await params).address);
  if (!isValidSolanaAddress(address)) return { title: "Ice report · Thin Ice" };
  const sp = await searchParams;
  const nft = nftParam(sp.nft);
  const theme = cardTheme(typeof sp.theme === "string" ? sp.theme : null).id;
  // A mint opened here redirects in the browser; crawlers don't follow that, so give them the token card.
  const isMint = await isMintAccount(address).catch(() => false);
  const card = shareUrls(isMint ? "token" : "wallet", address, nft, theme).cardPath;
  const title = "How thick is this wallet's ice? · Thin Ice";
  const description = "Market value from CoinGecko next to what live Jupiter quotes would actually pay, position by position.";
  return {
    title: "Ice report · Thin Ice",
    openGraph: { title, description, images: [{ url: card, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

export default function WalletPage({ params, searchParams }: PageProps<"/w/[address]">) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Report params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Report({ params, searchParams }: Pick<PageProps<"/w/[address]">, "params" | "searchParams">) {
  const address = decodeURIComponent((await params).address);
  const sp = await searchParams;
  const nft = nftParam(sp.nft);
  const theme = cardTheme(typeof sp.theme === "string" ? sp.theme : null).id;
  await connection(); // live market data: always rendered at request time
  // A token mint pasted into the wallet box gets the token page instead.
  if (isValidSolanaAddress(address) && (await isMintAccount(address).catch(() => false))) redirect(`/t/${address}${theme !== "snow" ? `?theme=${theme}` : ""}`);
  let result: { ok: true; report: Awaited<ReturnType<typeof buildReport>> } | { ok: false; error: unknown };
  try {
    result = { ok: true, report: await buildReport(address) };
  } catch (error) {
    result = { ok: false, error };
  }
  if (result.ok) return <ReportView report={result.report} nft={nft} theme={theme} />;
  {
    const e = result.error;
    const known = e instanceof ReportError;
    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-10">
        <p className="ledger text-caption text-cracking">✕ {known ? e.code : "internal"}</p>
        <h1 className="mt-3 font-display text-h1">
          {known && e.code === "invalid-address" ? "That address doesn't look right." : "We couldn't measure this wallet."}
        </h1>
        <p className="mt-4 text-lead text-muted">
          {known ? e.message : "Something went wrong while reading the data."}{" "}
          {known && e.code === "invalid-address"
            ? "Copy it again from your wallet's Receive screen."
            : "The data providers may be busy. Try again in a minute."}
        </p>
        <div className="mt-8 flex gap-3">
          <Link href="/" className="h-12 inline-flex items-center rounded-pill bg-accent px-6 text-accent-ink">
            Try another address
          </Link>
          {!(known && e.code === "invalid-address") && (
            <Link href={`/w/${address}`} className="h-12 inline-flex items-center rounded-pill border border-line-strong px-6">
              Retry
            </Link>
          )}
        </div>
      </div>
    );
  }
}

function ReportSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4" aria-busy="true">
      <p className="sr-only" role="status">
        Measuring the ice: reading balances, prices and live sell quotes…
      </p>
      <div aria-hidden="true">
        <div className="skeleton h-4 w-64 rounded" />
        <div className="skeleton mt-5 h-16 w-full max-w-3xl rounded-xl" />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-32 rounded-card" />
          ))}
        </div>
        <div className="mt-14 space-y-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid gap-4 md:grid-cols-[15rem_1fr_14rem] items-center">
              <div className="skeleton h-10 rounded-xl" />
              <div className="skeleton h-12 rounded-xl" />
              <div className="skeleton h-10 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-10 text-small text-muted">Asking the market what your tokens would really sell for…</p>
    </div>
  );
}
