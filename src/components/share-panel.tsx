"use client";

import { useEffect, useId, useState } from "react";
import { CARD_THEME_IDS, CARD_THEMES, shareUrls, type CardThemeId } from "@/lib/card-themes";

interface StickerNft {
  mint: string;
  name: string;
  collection: { name: string; floorNative: number | null; nativeSymbol: string };
}

type NftState = { status: "idle" | "loading" } | { status: "done"; nfts: StickerNft[] } | { status: "error" };

/**
 * Share card for a wallet or a token. The card is a server-rendered PNG built from the same report as the page.
 * Wallets can add one NFT sticker, chosen only from NFTs the wallet holds in CoinGecko-listed verified collections.
 */
export function SharePanel({
  kind,
  id,
  shareText,
  initialNft = null,
  initialTheme = "snow",
}: {
  kind: "wallet" | "token";
  id: string;
  shareText: string;
  initialNft?: string | null;
  initialTheme?: CardThemeId;
}) {
  const [open, setOpen] = useState(false);
  const [nft, setNft] = useState<string | null>(initialNft);
  const [theme, setTheme] = useState<CardThemeId>(initialTheme);
  const [nfts, setNfts] = useState<NftState>({ status: "idle" });
  const [img, setImg] = useState<{ src: string; state: "loading" | "ok" | "error" } | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const headingId = useId();

  // Page and card carry the same choices, so a shared link's og:image is exactly the card previewed here.
  const { cardPath, pagePath } = shareUrls(kind, id, nft, theme);
  const pageUrl = `${origin}${pagePath}`;
  const imgState = img && img.src === cardPath ? img.state : "loading";

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- origin only exists in the browser
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!open || kind !== "wallet" || nfts.status !== "idle") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start of a fetch triggered by opening the panel
    setNfts({ status: "loading" });
    fetch(`/api/nfts?address=${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { nfts: StickerNft[] }) => setNfts({ status: "done", nfts: d.nfts }))
      .catch(() => setNfts({ status: "error" }));
  }, [open, kind, id, nfts.status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const xUrl = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(pageUrl)}`;

  return (
    <section aria-labelledby={headingId} className="mt-10 rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={headingId} className="font-display text-title">
            Share this ice
          </h2>
          <p className="text-small text-muted">A card with the same numbers as this page, sources and time printed on it.</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="h-11 rounded-pill border border-line-strong px-5 text-small font-medium text-ink hover:border-accent"
        >
          {open ? "Hide the card" : "Make a share card"}
        </button>
      </div>

      {open && (
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            <div className="relative aspect-[1200/630] w-full overflow-hidden rounded-xl border border-line bg-sunk">
              {imgState === "loading" && (
                <p className="absolute inset-0 grid place-items-center text-small text-muted" role="status">
                  Drawing the card from live quotes…
                </p>
              )}
              {imgState === "error" && (
                <p className="absolute inset-0 grid place-items-center px-6 text-center text-small text-cracking" role="alert">
                  ✕ The card couldn&apos;t be drawn right now. The data providers may be busy; try again in a minute.
                </p>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={cardPath}
                src={cardPath}
                alt={`Share card: ${shareText}`}
                width={1200}
                height={630}
                onLoad={() => setImg({ src: cardPath, state: "ok" })}
                onError={() => setImg({ src: cardPath, state: "error" })}
                className={`h-full w-full object-cover transition-opacity ${imgState === "ok" ? "opacity-100" : "opacity-0"}`}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={copy} className="h-11 rounded-pill bg-accent px-5 text-small font-medium text-accent-ink">
                {copied ? "Link copied" : "Copy link"}
              </button>
              <a href={xUrl} target="_blank" rel="noopener noreferrer" className="h-11 inline-flex items-center rounded-pill border border-line-strong px-5 text-small font-medium text-ink hover:border-accent">
                Post on X ↗
              </a>
              <a href={cardPath} download={`thin-ice-${id.slice(0, 6)}.png`} className="h-11 inline-flex items-center rounded-pill border border-line-strong px-5 text-small font-medium text-ink hover:border-accent">
                Download image
              </a>
              <span className="sr-only" role="status">
                {copied ? "Link copied to the clipboard" : ""}
              </span>
            </div>
            <p className="mt-3 text-caption text-muted">
              The link is also a Solana Blink: in Blink-aware clients it unfolds into a &ldquo;Check the ice&rdquo; card anyone can press, read-only.{" "}
              <a
                href={`https://dial.to/?action=${encodeURIComponent(`solana-action:${origin}/api/actions/ice/a/${id}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline underline-offset-2"
              >
                Preview the Blink ↗
              </a>
            </p>
          </div>

          <div className="space-y-6">
          <fieldset>
            <legend className="text-small font-medium text-ink">Card colours</legend>
            <p className="mt-1 text-caption text-muted">Ice-state colours keep their meaning in every theme.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {CARD_THEME_IDS.map((tid) => {
                const t = CARD_THEMES[tid];
                return (
                  <label
                    key={tid}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-2 bg-surface px-2.5 py-2 text-small has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent ${theme === tid ? "border-accent" : "border-line hover:border-line-strong"}`}
                  >
                    <input type="radio" name="card-theme" checked={theme === tid} onChange={() => setTheme(tid)} className="sr-only" />
                    <span
                      aria-hidden="true"
                      className="relative size-6 shrink-0 overflow-hidden rounded-full border border-line-strong"
                      style={{ backgroundColor: t.bg, backgroundImage: t.bgImage }}
                    >
                      <span className="absolute bottom-0.5 right-0.5 size-2.5 rounded-full" style={{ backgroundColor: t.states.solid.color }} />
                      <span className="absolute left-0.5 top-0.5 size-2 rounded-full" style={{ backgroundColor: t.accent }} />
                    </span>
                    <span className="text-ink">{t.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {kind === "wallet" && (
            <fieldset>
              <legend className="text-small font-medium text-ink">NFT sticker</legend>
              <p className="mt-1 text-caption text-muted">
                Only NFTs this wallet holds, from verified collections CoinGecko lists, so airdropped spam never shows up.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <StickerOption checked={nft === null} onSelect={() => setNft(null)} label="No sticker">
                  <span className="grid size-full place-items-center text-caption text-muted">None</span>
                </StickerOption>
                {nfts.status === "done" &&
                  nfts.nfts.slice(0, 11).map((n) => (
                    <StickerOption key={n.mint} checked={nft === n.mint} onSelect={() => setNft(n.mint)} label={`${n.name}, ${n.collection.name}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/nft-image?address=${id}&mint=${n.mint}`} alt="" width={96} height={96} loading="lazy" className="size-full object-cover" />
                    </StickerOption>
                  ))}
              </div>
              {nfts.status === "loading" && (
                <p className="mt-3 text-caption text-muted" role="status">
                  Looking for listed NFTs in this wallet…
                </p>
              )}
              {nfts.status === "done" && nfts.nfts.length === 0 && (
                <p className="mt-3 text-caption text-muted">No NFTs from CoinGecko-listed collections in this wallet.</p>
              )}
              {nfts.status === "error" && <p className="mt-3 text-caption text-thin">◇ Couldn&apos;t read this wallet&apos;s NFTs right now.</p>}
              <p className="mt-3 text-caption text-muted">Compressed NFTs and Metaplex Core assets aren&apos;t supported yet.</p>
            </fieldset>
          )}
          </div>
        </div>
      )}
    </section>
  );
}

function StickerOption({ checked, onSelect, label, children }: { checked: boolean; onSelect: () => void; label: string; children: React.ReactNode }) {
  return (
    <label
      className={`relative block aspect-square cursor-pointer overflow-hidden rounded-xl border-2 bg-sunk has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent ${checked ? "border-accent" : "border-transparent hover:border-line-strong"}`}
      title={label}
    >
      <input type="radio" name="sticker" checked={checked} onChange={onSelect} className="sr-only" aria-label={label} />
      {children}
    </label>
  );
}
