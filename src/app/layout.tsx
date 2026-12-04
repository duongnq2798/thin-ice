import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "./globals.css";
import { ProofLine } from "@/components/proof-line";
import { ConnectButton, WalletProvider } from "@/components/wallet";

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : `http://localhost:${process.env.PORT ?? 3000}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Thin Ice: what your Solana tokens would really sell for",
  description:
    "Paste a Solana wallet or token. Thin Ice prices it twice: the market price from CoinGecko, and what a live Jupiter quote would actually pay. See what is on thin ice before winter.",
  // The share image itself comes from src/app/opengraph-image.tsx and twitter-image.tsx (file convention).
  openGraph: {
    type: "website",
    siteName: "Thin Ice",
    title: "Thin Ice: what your Solana tokens would really sell for",
    description: "The CoinGecko price next to a live Jupiter sell quote, for any Solana wallet or token.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Thin Ice: what your Solana tokens would really sell for",
    description: "The CoinGecko price next to a live Jupiter sell quote, for any Solana wallet or token.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col">
        <WalletProvider>
          <ProofLine />
          <header className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 flex items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-ink"
              aria-label="Thin Ice home"
            >
              <Logo />
              <span className="font-display text-title leading-none whitespace-nowrap">
                Thin Ice
              </span>
            </Link>
            <nav className="flex items-center gap-5 text-small text-muted">
              <Link href="/limits" className="hover:text-ink hidden sm:inline">
                How it works
              </Link>
              <ConnectButton />
            </nav>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="mt-24 border-t border-line">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between text-small text-muted">
              <p>
                Market & onchain data by{" "}
                <a
                  href="https://www.coingecko.com/en/api"
                  className="underline decoration-line-strong underline-offset-4 hover:text-ink"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  CoinGecko API
                </a>
                {" · "}Sell quotes by{" "}
                <a
                  href="https://jup.ag"
                  className="underline decoration-line-strong underline-offset-4 hover:text-ink"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Jupiter
                </a>
              </p>
              <p className="ledger text-caption">
                No trackers · No cookies · We never hold your funds · Not
                financial advice
              </p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}

function Logo() {
  // Three stacked plates: the top one cracked. The mark is the product's own metaphor.
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M3 20.5 L25 20.5 L23 24 L5 24 Z" fill="var(--color-accent)" />
      <path
        d="M5 14 L23 14 L21.5 17.5 L6.5 17.5 Z"
        fill="var(--color-accent)"
        opacity="0.7"
      />
      <path
        d="M7 7.5 L13 7.5 L12 11 L8 11 Z M14.5 7.5 L21 7.5 L20 11 L13.6 11 Z"
        fill="var(--color-accent)"
        opacity="0.45"
      />
    </svg>
  );
}
