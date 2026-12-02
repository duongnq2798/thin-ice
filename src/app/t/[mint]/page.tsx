import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { TokenView } from "@/components/token-view";
import { cardTheme, shareUrls, type CardThemeId } from "@/lib/card-themes";
import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { buildTokenReport, isMintAccount, TokenReportError, type TokenReport } from "@/lib/token-report";

const themeOf = (v: string | string[] | undefined): CardThemeId => cardTheme(typeof v === "string" ? v : null).id;

export async function generateMetadata({ params, searchParams }: PageProps<"/t/[mint]">): Promise<Metadata> {
  const mint = decodeURIComponent((await params).mint);
  if (!isValidSolanaAddress(mint)) return { title: "Token ice · Thin Ice" };
  const card = shareUrls("token", mint, null, themeOf((await searchParams).theme)).cardPath;
  const title = "How thick is the ice under this token? · Thin Ice";
  const description = "What selling $100 to $1M would really pay, from live Jupiter quotes next to the CoinGecko price, plus the biggest holder's exit.";
  return {
    title: "Token ice · Thin Ice",
    openGraph: { title, description, images: [{ url: card, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

export default function TokenPage({ params, searchParams }: PageProps<"/t/[mint]">) {
  return (
    <Suspense fallback={<TokenSkeleton />}>
      <Report params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Report({ params, searchParams }: Pick<PageProps<"/t/[mint]">, "params" | "searchParams">) {
  const mint = decodeURIComponent((await params).mint);
  const theme = themeOf((await searchParams).theme);
  await connection(); // live quotes: always rendered at request time
  if (!isValidSolanaAddress(mint)) return <Problem code="invalid-address" title="That address doesn't look right." body="A Solana token address is 32 to 44 letters and numbers." />;
  let isMint: boolean;
  try {
    isMint = await isMintAccount(mint);
  } catch {
    return <Problem code="upstream" title="We couldn't read this address." body="Solana RPC may be busy. Try again in a minute." retry={`/t/${mint}`} />;
  }
  // A wallet pasted here gets the wallet report instead.
  if (!isMint) redirect(`/w/${mint}`);

  let t: TokenReport;
  try {
    t = await buildTokenReport(mint);
  } catch (e) {
    if (e instanceof TokenReportError && e.code === "no-price") {
      return <Problem code="no-price" title="There is no market to measure." body={`${e.message} Without a price there is nothing to compare the quotes with.`} />;
    }
    return <Problem code="upstream" title="We couldn't measure this token." body="The data providers may be busy. Try again in a minute." retry={`/t/${mint}`} />;
  }
  return <TokenView t={t} theme={theme} />;
}

function Problem({ code, title, body, retry }: { code: string; title: string; body: string; retry?: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-10">
      <p className="ledger text-caption text-cracking">✕ {code}</p>
      <h1 className="mt-3 font-display text-h1">{title}</h1>
      <p className="mt-4 text-lead text-muted">{body}</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="h-12 inline-flex items-center rounded-pill bg-accent px-6 text-accent-ink">
          Try another address
        </Link>
        {retry && (
          <Link href={retry} className="h-12 inline-flex items-center rounded-pill border border-line-strong px-6">
            Retry
          </Link>
        )}
      </div>
    </div>
  );
}

function TokenSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4" aria-busy="true">
      <p className="sr-only" role="status">
        Measuring the ice under this token: live quotes from $100 to $1M…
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
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="grid gap-4 md:grid-cols-[8rem_1fr_15rem] items-center">
              <div className="skeleton h-8 rounded-xl" />
              <div className="skeleton h-12 rounded-xl" style={{ width: `${30 + i * 17.5}%` }} />
              <div className="skeleton h-10 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-10 text-small text-muted">Asking the market how much of it could really be sold…</p>
    </div>
  );
}
