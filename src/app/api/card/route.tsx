import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { cardSafeText, toCardData } from "@/lib/card";
import { keepText, missingText } from "@/lib/format";
import { imageAsDataUri, ownedListedNfts } from "@/lib/nft";
import { ogFonts } from "@/lib/og-fonts";
import { buildReport } from "@/lib/report";
import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { tokenHeadline } from "@/lib/token-math";
import { buildTokenReport, isMintAccount } from "@/lib/token-report";
import { cardTheme, type CardTheme } from "@/lib/card-themes";
import type { IceState } from "@/lib/types";
import { scenarioMove } from "@/lib/winter";

export const maxDuration = 60;

const STATE_LABEL: Record<IceState, string> = {
  solid: "Solid",
  firm: "Firm",
  thin: "Thin ice",
  cracking: "Cracking",
  "open-water": "Open water",
  unpriced: "Not measured",
};

/** A tile's colour role; the theme turns it into colours. */
type Tone = "surface" | "accent" | "muted" | IceState;

function toneColors(th: CardTheme, tone: Tone): { bg: string; border: string; value: string } {
  if (tone === "surface") return { bg: th.surface, border: th.line, value: th.ink };
  if (tone === "accent") return { bg: th.accentTile, border: th.accent, value: th.ink };
  if (tone === "muted") return { bg: th.mutedTile, border: th.line, value: th.ink };
  return { bg: th.states[tone].bg, border: th.states[tone].color, value: th.states[tone].color };
}

const usd = (n: number): string =>
  Math.abs(n) >= 1e9
    ? `$${(n / 1e9).toFixed(1)}B`
    : Math.abs(n) >= 1e6
    ? `$${(n / 1e6).toFixed(Math.abs(n) >= 1e7 ? 0 : 1)}M`
    : Math.abs(n) >= 1e4
      ? `$${Math.round(n / 1e3)}k`
      : n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 });

/**
 * The page's keep rule (keepText): 99.6% never reads 100%, a tiny ratio reads "under 0.1%", never "0%". A quote above
 * the screen price is shortened to "100%+" to fit a tile; the page carries the full "+X% above screen price" wording.
 */
const keep = (r: number | null) => (r !== null && r > 1.005 ? "100%+" : keepText(r));
/**
 * A slab's printed percentage, short enough for a 160px column: keep() with "under 0.1%" written "<0.1%", and "none"
 * when Jupiter returned no sell quote at all (the state line under it says Open water).
 */
const slabLabel = (r: number | null | "no-route") => (r === "no-route" ? "none" : keep(r).replace(/^under /, "<"));
/** Ladder sizes: $100, $1k, $10k, $100k, $1M. */
const size = (n: number) => (n >= 1e6 ? `$${n / 1e6}M` : n >= 1e3 ? `$${n / 1e3}k` : `$${n}`);

const stampOf = (iso: string) => {
  const when = new Date(iso);
  return `${when.toUTCString().slice(5, 16)} · ${when.toISOString().slice(11, 16)} UTC`;
};

interface TileSpec {
  label: string;
  value: string;
  note: string;
  tone: Tone;
}
interface SlabSpec {
  top: string;
  state: IceState;
  /** 0..1, only for the slab's drawn thickness. */
  ratio: number;
  /** The printed percentage, from the unclamped quote ratio with the page's rounding (keepText). */
  label: string;
}
interface CardSpec {
  headline: string;
  tiles: TileSpec[];
  slabs: SlabSpec[];
  id: string;
  sourcesLine: string;
  sticker: { src: string; title: string; sub: string } | null;
}

/**
 * GET /api/card?address=…&nft=<mint>  → wallet share card
 * GET /api/card?mint=…                → token share card
 * 1200×630 PNG. Every number comes from the same report the page shows.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mint = sp.get("mint");
  const address = sp.get("address");
  const nftMint = sp.get("nft");
  const theme = cardTheme(sp.get("theme"));
  try {
    if (mint) {
      if (!isValidSolanaAddress(mint) || !(await isMintAccount(mint))) return new Response("Not a token mint", { status: 400 });
      return await render(await tokenCard(mint), theme);
    }
    if (!address || !isValidSolanaAddress(address) || (nftMint && !isValidSolanaAddress(nftMint))) {
      return new Response("Invalid address", { status: 400 });
    }
    return await render(await walletCard(address, nftMint), theme);
  } catch {
    return new Response("Couldn't build the card right now", { status: 502 });
  }
}

async function walletCard(address: string, nftMint: string | null): Promise<CardSpec> {
  const [report, nfts] = await Promise.all([buildReport(address), nftMint ? ownedListedNfts(address).catch(() => []) : Promise.resolve([])]);
  const d = toCardData(report);
  // Only an NFT this wallet holds, from a CoinGecko-listed verified collection, can be the sticker.
  const nft = nfts.find((n) => n.mint === nftMint) ?? null;
  const img = nft ? ((await imageAsDataUri(nft.imageUrl)) ?? (await imageAsDataUri(nft.collection.image))) : null;
  const tone: Tone = d.haircutPct >= 0.1 ? "cracking" : d.haircutPct >= 0.03 ? "thin" : "solid";
  return {
    headline: d.headline,
    tiles: [
      { label: "On screen", value: usd(d.marketUsd), note: "balance × CoinGecko price", tone: "surface" },
      { label: "If you sold everything now", value: usd(d.exitUsd), note: "one live Jupiter quote per coin, all at once", tone: "accent" },
      {
        label: "Missing if sold all at once",
        value: usd(d.haircutUsd),
        note: `${missingText(d.haircutPct)} of the screen value · a what-if`,
        tone,
      },
      { label: "If SOL fell 30%", value: usd(d.winter30Exit), note: "sell-it-all value, estimated", tone: "muted" },
    ],
    slabs: d.slabs.map((s) => ({
      top: s.symbol,
      state: s.state,
      ratio: Math.max(0, Math.min(1, s.ratio ?? 0)),
      label: slabLabel(s.state === "unpriced" ? null : s.exitStatus === "no-route" ? "no-route" : s.ratio),
    })),
    id: d.address,
    sourcesLine: `${d.dataMode === "dev-keyless" ? "DEV DATA (keyless) · " : ""}Data by CoinGecko API · quotes by Jupiter · ${stampOf(d.generatedAt)}`,
    sticker:
      nft && img
        ? {
            src: img,
            title: cardSafeText(nft.name, 22),
            sub: nft.collection.floorNative !== null ? `floor ${nft.collection.floorNative} ${nft.collection.nativeSymbol} · CoinGecko` : "CoinGecko-listed",
          }
        : null,
  };
}

async function tokenCard(mint: string): Promise<CardSpec> {
  const t = await buildTokenReport(mint);
  const symbol = cardSafeText(t.symbol, 12);
  const rung = (size: number) => t.ladder.find((s) => s.sizeUsd === size);
  const hr = t.headroom;
  const logo = await imageAsDataUri(t.logo);
  const ladderTile = (sz: number, label: string): TileSpec => {
    const s = rung(sz);
    return {
      label,
      value: s?.status === "no-route" ? "No sell quote" : keep(s?.ratio ?? null),
      note: s?.outUsd != null ? `${size(sz)} sold → ${usd(s.outUsd)} USDC` : "quote failed",
      tone: s?.state ?? "unpriced",
    };
  };
  const fourth: TileSpec =
    t.whale && t.whale.ratio !== null
      ? {
          label: "Top wallet sells it all",
          value: keep(t.whale.ratio),
          note: `kept of ${usd(t.whale.valueUsd)} · it holds ${t.whale.holder.pct?.toFixed(1) ?? "?"}%`,
          tone: t.whale.ratio < 0.5 ? "cracking" : "muted",
        }
      : {
          label: "If SOL fell 30%",
          value: t.beta ? `${(scenarioMove(t.beta.value, 0.3) * 100).toFixed(0)}%` : "n/a",
          note: t.beta?.source === "measured" ? "price move, from 30-day history" : "price move, assumed 1:1",
          tone: "muted",
        };
  return {
    headline: tokenHeadline(symbol, { okUsd: hr.okUsd, capped: hr.capped }, usd),
    tiles: [
      ladderTile(1_000, `Sell $1k of ${symbol}`),
      ladderTile(100_000, "Sell $100k at once"),
      {
        label: "Clean exit, one sale",
        value: hr.okUsd === null ? "none" : `${hr.capped ? "> " : ""}${usd(hr.okUsd)}`,
        note: "largest sale keeping 95%+",
        tone: "accent",
      },
      fourth,
    ],
    slabs: t.ladder.map((s) => ({
      top: size(s.sizeUsd),
      state: s.state,
      ratio: Math.max(0, Math.min(1, s.ratio ?? 0)),
      label: slabLabel(s.status === "no-route" ? "no-route" : s.ratio),
    })),
    id: t.mint,
    sourcesLine: `${t.dataMode === "dev-keyless" ? "DEV DATA (keyless) · " : ""}Price & holders by CoinGecko API · quotes by Jupiter · ${stampOf(t.generatedAt)}`,
    sticker: logo ? { src: logo, title: symbol, sub: t.priceUsd ? `CoinGecko price ${priceText(t.priceUsd)}` : "CoinGecko" } : null,
  };
}

function priceText(p: number) {
  return p >= 1 ? `$${p.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `$${p.toPrecision(3)}`;
}

async function render(c: CardSpec, th: CardTheme) {
  const long = c.headline.length > 34;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: th.bg,
          // Satori fails on an undefined backgroundImage, so only set it when the theme has a gradient.
          ...(th.bgImage ? { backgroundImage: th.bgImage } : {}),
          padding: "44px 56px 36px",
          fontFamily: "Inter",
          color: th.ink,
          position: "relative",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <svg width="34" height="34" viewBox="0 0 28 28">
            <path d="M3 20.5 L25 20.5 L23 24 L5 24 Z" fill={th.accent} />
            <path d="M5 14 L23 14 L21.5 17.5 L6.5 17.5 Z" fill={th.accent} opacity="0.7" />
            <path d="M7 7.5 L13 7.5 L12 11 L8 11 Z M14.5 7.5 L21 7.5 L20 11 L13.6 11 Z" fill={th.accent} opacity="0.45" />
          </svg>
          <div style={{ fontFamily: "Serif", fontSize: 34 }}>Thin Ice</div>
          <div style={{ fontFamily: "Mono", fontSize: 16, color: th.muted, marginLeft: 10 }}>How thick is the ice?</div>
        </div>

        <div style={{ display: "flex", fontFamily: "Serif", fontSize: long ? 52 : 60, lineHeight: 1.05, marginTop: 22, maxWidth: c.sticker ? 860 : 1040, letterSpacing: -1 }}>
          {c.headline}
        </div>

        <div style={{ display: "flex", gap: 16, marginTop: 26 }}>
          {c.tiles.map((t, i) => {
            const tc = toneColors(th, t.tone);
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column", width: 260, padding: "18px 20px", background: tc.bg, border: `2px solid ${tc.border}`, borderRadius: 22 }}>
                <span style={{ fontSize: 17, color: th.muted }}>{t.label}</span>
                {/* Long values ("No sell quote", "under 0.1%") drop to 28px so they stay on one line in a 260px tile. */}
                <span style={{ fontFamily: "Mono", fontWeight: 600, fontSize: t.value.length > 9 ? 28 : 38, marginTop: 6, color: tc.value, letterSpacing: -1 }}>{t.value}</span>
                <span style={{ fontSize: 13, color: th.muted, marginTop: 6 }}>{t.note}</span>
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 14, marginTop: 24, alignItems: "flex-end" }}>
          {c.slabs.map((s, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", width: c.slabs.length > 5 ? 160 : 196 }}>
              <div style={{ display: "flex", height: 52, alignItems: "flex-end" }}>
                <div style={{ display: "flex", width: "100%", height: 8 + Math.round(40 * s.ratio), background: th.ice, borderTop: `4px solid ${th.states[s.state].color}`, borderRadius: 4 }} />
              </div>
              <div style={{ display: "flex", height: 3, background: th.water, marginTop: 3, borderRadius: 2 }} />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontFamily: "Mono", fontSize: 17 }}>
                <span style={{ fontWeight: 600 }}>{s.top}</span>
                <span style={{ color: th.states[s.state].color }}>{s.label}</span>
              </div>
              <div style={{ display: "flex", fontSize: 13, color: th.muted }}>{STATE_LABEL[s.state]}</div>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: "auto", fontFamily: "Mono", fontSize: 15, color: th.muted }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ color: th.ink }}>{c.id}</span>
            <span>{c.sourcesLine}</span>
          </div>
          <span style={{ color: th.accent }}>thin-ice-phi.vercel.app</span>
        </div>

        {c.sticker && (
          <div style={{ position: "absolute", top: 20, right: 60, display: "flex", flexDirection: "column", alignItems: "center", transform: "rotate(5deg)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.sticker.src} width={128} height={128} style={{ borderRadius: 999, border: `6px solid ${th.sticker}`, boxShadow: "0 10px 28px rgba(11,22,32,0.28)", objectFit: "cover" }} alt="" />
            {/* The pill is always light, so its text uses fixed dark colours in every theme. */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: -12, background: th.sticker, borderRadius: 999, padding: "4px 14px", boxShadow: "0 4px 12px rgba(11,22,32,0.16)", color: "#0b1620" }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{c.sticker.title}</span>
              <span style={{ fontFamily: "Mono", fontSize: 12, color: "#4a5966" }}>{c.sticker.sub}</span>
            </div>
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: await ogFonts(),
      headers: { "cache-control": "public, max-age=300, s-maxage=600, stale-while-revalidate=600" },
    },
  );
}
