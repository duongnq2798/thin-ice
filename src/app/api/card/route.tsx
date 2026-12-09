import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { cardSafeText, toCardData } from "@/lib/card";
import { keepText } from "@/lib/format";
import { imageAsDataUri, ownedListedNfts } from "@/lib/nft";
import { ogFonts } from "@/lib/og-fonts";
import { buildReport } from "@/lib/report";
import { isValidSolanaAddress } from "@/lib/solana-rpc";
import { buildTokenReport, isMintAccount } from "@/lib/token-report";
import { cardTheme, type CardTheme } from "@/lib/card-themes";
import { ART, floeField, pts } from "@/lib/card-art";
import type { IceState } from "@/lib/types";

export const maxDuration = 60;

/** A tile's colour role; the theme turns it into colours. */
type Tone = "surface" | "accent" | "muted" | IceState;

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

interface FloeSpec {
  top: string;
  state: IceState;
  /** 0..1, only for the floe's drawn thickness. */
  ratio: number;
  /** The printed percentage, from the unclamped quote ratio with the page's rounding (keepText). */
  label: string;
  weight: number;
}
interface FigureSpec {
  label: string;
  value: string;
  tone?: Tone;
}
interface CardSpec {
  /** The ice state the badge names. */
  badge: IceState;
  hero: { value: string; caption: string; state: IceState };
  figures: FigureSpec[];
  /** Gain on paper → after selling (wallet cards with CoinGecko wallet PnL). */
  pnl: { paper: string; after: string; paperTone: Tone; afterTone: Tone; note: string } | null;
  counts: string;
  floes: FloeSpec[];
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
  const signTone = (n: number): Tone => (n > 0 ? "solid" : n < 0 ? "cracking" : "surface");
  return {
    badge: d.keepState,
    hero:
      d.keepRatio === null
        ? { value: usd(0), caption: "Nothing here to melt.", state: "unpriced" }
        : { value: keep(d.keepRatio), caption: "kept if it all sold at once", state: d.keepState },
    figures: [
      { label: "On screen", value: usd(d.marketUsd) },
      { label: "Real exit, live quotes", value: usd(d.exitUsd), tone: "accent" },
      // Below half a cent the card's rounding would print "−$0.00"; that is no loss.
      { label: "Missing", value: d.haircutUsd >= 0.005 ? `−${usd(d.haircutUsd)}` : usd(0), tone: d.marketUsd > 0 ? tone : "surface" },
    ],
    pnl: d.gains
      ? {
          paper: signed(d.gains.paperUsd),
          after: signed(d.gains.afterSaleUsd),
          paperTone: signTone(d.gains.paperUsd),
          afterTone: signTone(d.gains.afterSaleUsd),
          note: `${d.gains.positions} coin${d.gains.positions === 1 ? "" : "s"} · cost = CoinGecko avg buy price`,
        }
      : null,
    counts:
      d.positions === 0
        ? "No priced coins"
        : `${d.positions} coin${d.positions === 1 ? "" : "s"} checked · ${d.thinCount === 0 ? "none" : d.thinCount} below firm ice`,
    floes: d.slabs.map((s) => ({
      top: s.symbol,
      state: s.state,
      ratio: Math.max(0, Math.min(1, s.ratio ?? 0)),
      label: slabLabel(s.state === "unpriced" ? null : s.exitStatus === "no-route" ? "no-route" : s.ratio),
      weight: s.valueUsd,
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
  const rungFigure = (sz: number): FigureSpec => {
    const s = rung(sz);
    return { label: `${size(sz)} sale keeps`, value: s?.status === "no-route" ? "no quote" : keep(s?.ratio ?? null), tone: s?.state ?? "unpriced" };
  };
  const ten = rung(10_000);
  const badge: IceState = ten?.state ?? "unpriced";
  return {
    badge,
    hero: {
      value: hr.okUsd === null ? "none" : `${hr.capped ? ">" : ""}${usd(hr.okUsd)}`,
      caption: `of ${symbol} sells in one go, keeping 95%+`,
      state: hr.okUsd === null ? "cracking" : badge,
    },
    figures: [rungFigure(1_000), rungFigure(100_000), t.whale && t.whale.ratio !== null ? { label: "Top wallet's sale keeps", value: keep(t.whale.ratio), tone: t.whale.ratio < 0.5 ? "cracking" : "surface" } : rungFigure(1_000_000)],
    pnl: null,
    counts: t.priceUsd ? `${symbol} · CoinGecko price ${priceText(t.priceUsd)}` : symbol,
    floes: t.ladder.map((s) => ({
      top: size(s.sizeUsd),
      state: s.state,
      ratio: Math.max(0, Math.min(1, s.ratio ?? 0)),
      label: slabLabel(s.status === "no-route" ? "no-route" : s.ratio),
      weight: s.sizeUsd,
    })),
    id: t.mint,
    sourcesLine: `${t.dataMode === "dev-keyless" ? "DEV DATA (keyless) · " : ""}Data by CoinGecko API · quotes by Jupiter · ${stampOf(t.generatedAt)}`,
    sticker: logo ? { src: logo, title: symbol, sub: t.priceUsd ? `CoinGecko price ${priceText(t.priceUsd)}` : "CoinGecko" } : null,
  };
}

function priceText(p: number) {
  return p >= 1 ? `$${p.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `$${p.toPrecision(3)}`;
}

/** "+$43k", "−$1,204", "$0": the card's money rounding with the sign spelled out. */
const signed = (n: number) => (Math.abs(n) < 0.005 ? "$0" : `${n > 0 ? "+" : "−"}${usd(Math.abs(n))}`);

const BADGE: Record<IceState, string> = {
  solid: "SOLID ICE",
  firm: "FIRM ICE",
  thin: "THIN ICE",
  cracking: "CRACKING",
  "open-water": "OPEN WATER",
  unpriced: "NOT MEASURED",
};

/** #rrggbb plus an alpha byte. */
const alpha = (hex: string, a: number) => `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

function IceArt({ c, th }: { c: CardSpec; th: CardTheme }) {
  const a = th.art;
  const floes = floeField(c.floes.map((f, i) => ({ key: `${f.top}:${i}`, state: f.state, ratio: f.ratio, weight: f.weight })));
  const H = ART.horizon;
  // Draw back to front: slots were assigned front first.
  const order = [...floes].reverse();
  return (
    <svg width={ART.width} height={ART.height} viewBox={`0 0 ${ART.width} ${ART.height}`} style={{ position: "absolute", top: 0, right: 0 }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a.skyTop} />
          <stop offset="1" stopColor={a.skyBottom} />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a.waterTop} />
          <stop offset="1" stopColor={a.waterBottom} />
        </linearGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={th.bg} stopOpacity="1" />
          <stop offset="0.28" stopColor={th.bg} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a.iceSide} />
          <stop offset="1" stopColor={a.iceSide} stopOpacity="0.75" />
        </linearGradient>
        {a.aurora && (
          <linearGradient id="aurora" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0" stopColor={a.aurora[0]} stopOpacity="0" />
            <stop offset="0.45" stopColor={a.aurora[0]} stopOpacity="0.55" />
            <stop offset="1" stopColor={a.aurora[1]} stopOpacity="0.15" />
          </linearGradient>
        )}
      </defs>
      <rect x="0" y="0" width={ART.width} height={H} fill="url(#sky)" />
      {a.aurora && (
        <>
          <path d={`M60 150 C 170 40, 300 190, 420 90 S 560 60, 620 120 L 620 175 C 540 120, 470 160, 410 200 S 210 120, 60 210 Z`} fill="url(#aurora)" />
          <path d={`M140 230 C 260 160, 360 250, 470 180 S 580 170, 620 200 L 620 225 C 520 210, 460 260, 360 262 S 230 215, 140 262 Z`} fill="url(#aurora)" opacity="0.6" />
          {[
            [90, 60], [180, 34], [260, 92], [350, 28], [470, 52], [540, 110], [400, 140], [150, 120], [580, 30], [310, 200],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 1.2 : 1.8} fill="#ffffff" opacity={i % 2 ? 0.55 : 0.85} />
          ))}
        </>
      )}
      {a.sun && <circle cx="460" cy={H - 18} r="64" fill={a.sun} opacity="0.75" />}
      <rect x="0" y={H} width={ART.width} height={ART.height - H} fill="url(#sea)" />
      <rect x="0" y={H - 1} width={ART.width} height="2" fill={a.iceTop} opacity="0.5" />
      {[H + 40, H + 95, H + 170, H + 260].map((y, i) => (
        <rect key={i} x={120 + i * 30} y={y} width={360 - i * 40} height="1.5" fill={a.iceTop} opacity={0.18 - i * 0.03} />
      ))}
      {order.map((g) => {
        const col = th.states[g.state].color;
        return (
          <g key={g.key}>
            {g.ripples.map((r, i) => (
              <ellipse key={i} cx={g.cx} cy={g.wy} rx={r.rx} ry={r.ry} fill="none" stroke={col} strokeWidth={2} opacity={0.8 - i * 0.22} />
            ))}
            {g.dashed && <ellipse cx={g.cx} cy={g.wy} rx={g.dashed.rx} ry={g.dashed.ry} fill="none" stroke={col} strokeWidth={2} strokeDasharray="6 6" />}
            {g.reflection.length > 0 && <polygon points={pts(g.reflection)} fill={a.iceSide} opacity="0.28" />}
            {g.side.length > 0 && <polygon points={pts(g.side)} fill="url(#side)" />}
            {g.facets.map((f, i) => (
              <polygon key={i} points={pts(f)} fill={i % 2 ? a.iceTop : a.waterBottom} opacity={i % 2 ? 0.16 : 0.12} />
            ))}
            {g.top.length > 0 && <polygon points={pts(g.top)} fill={a.iceTop} stroke={col} strokeWidth={3 * Math.max(0.6, g.scale)} strokeLinejoin="round" />}
            {g.crack && <polyline points={pts(g.crack)} fill="none" stroke={col} strokeWidth={2.4 * Math.max(0.6, g.scale)} strokeLinejoin="round" />}
            {g.shards.map((sh, i) => (
              <g key={i}>
                <polygon points={pts(sh.side)} fill={a.iceSide} />
                <polygon points={pts(sh.top)} fill={a.iceTop} stroke={col} strokeWidth={1.6} />
              </g>
            ))}
          </g>
        );
      })}
      <rect x="0" y="0" width={ART.width} height={ART.height} fill="url(#fade)" />
    </svg>
  );
}

/** Drawn state glyphs (the OG fonts have no ▰ ◇ ✕ 〰): same shapes as the page's legend. */
function StateGlyph({ state, color }: { state: IceState; color: string }) {
  const common = { width: 18, height: 18, viewBox: "0 0 18 18" };
  if (state === "solid") return <svg {...common}><rect x="1" y="5" width="16" height="8" rx="2" fill={color} /></svg>;
  if (state === "firm") return <svg {...common}><rect x="2" y="5.5" width="14" height="7" rx="2" fill="none" stroke={color} strokeWidth="2" /></svg>;
  if (state === "thin") return <svg {...common}><path d="M9 2 L16 9 L9 16 L2 9 Z" fill="none" stroke={color} strokeWidth="2" /></svg>;
  if (state === "cracking") return <svg {...common}><path d="M3 3 L15 15 M15 3 L3 15" stroke={color} strokeWidth="2.4" strokeLinecap="round" /></svg>;
  if (state === "open-water") return <svg {...common}><path d="M1 7 Q 5 3 9 7 T 17 7 M1 12 Q 5 8 9 12 T 17 12" fill="none" stroke={color} strokeWidth="2" /></svg>;
  return <svg {...common}><circle cx="9" cy="9" r="6" fill="none" stroke={color} strokeWidth="2" /></svg>;
}

function FloeLabels({ c, th }: { c: CardSpec; th: CardTheme }) {
  const floes = floeField(c.floes.map((f, i) => ({ key: `${f.top}:${i}`, state: f.state, ratio: f.ratio, weight: f.weight })));
  const byKey = new Map(c.floes.map((f, i) => [`${f.top}:${i}`, f]));
  const left = 1200 - ART.width;
  return (
    <>
      {floes.map((g) => {
        const f = byKey.get(g.key)!;
        const big = g.scale >= 0.9;
        return (
          <div
            key={g.key}
            style={{
              position: "absolute",
              left: left + g.label.x - 80,
              top: g.label.y,
              width: 160,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: big ? "5px 12px" : "3px 9px", borderRadius: 999, background: alpha(th.bg, 0.82), border: `1.5px solid ${alpha(th.states[f.state].color, 0.7)}`, fontFamily: "Mono", fontSize: big ? 18 : 14 }}>
              <span style={{ fontWeight: 600, color: th.ink }}>{f.top}</span>
              <span style={{ color: th.states[f.state].color, fontWeight: 600 }}>{f.label}</span>
            </div>
          </div>
        );
      })}
    </>
  );
}

async function render(c: CardSpec, th: CardTheme) {
  const heroColor = th.states[c.hero.state].color;
  const heroSize = c.hero.value.length > 6 ? 104 : 124;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: th.bg,
          // Satori fails on an undefined backgroundImage, so only set it when the theme has a gradient.
          ...(th.bgImage ? { backgroundImage: th.bgImage } : {}),
          fontFamily: "Inter",
          color: th.ink,
          position: "relative",
        }}
      >
        <IceArt c={c} th={th} />
        <FloeLabels c={c} th={th} />

        <div style={{ display: "flex", flexDirection: "column", width: 640, height: "100%", padding: "40px 0 32px 56px", position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <svg width="32" height="32" viewBox="0 0 28 28">
              <path d="M3 20.5 L25 20.5 L23 24 L5 24 Z" fill={th.accent} />
              <path d="M5 14 L23 14 L21.5 17.5 L6.5 17.5 Z" fill={th.accent} opacity="0.7" />
              <path d="M7 7.5 L13 7.5 L12 11 L8 11 Z M14.5 7.5 L21 7.5 L20 11 L13.6 11 Z" fill={th.accent} opacity="0.45" />
            </svg>
            <div style={{ fontFamily: "Serif", fontSize: 32 }}>Thin Ice</div>
            <div style={{ fontFamily: "Mono", fontSize: 14, letterSpacing: 3, color: th.muted, marginLeft: 12 }}>EXIT CHECK · SOLANA</div>
          </div>

          <div style={{ display: "flex", marginTop: 26 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 16px", borderRadius: 999, background: th.states[c.badge].bg, border: `2px solid ${th.states[c.badge].color}`, color: th.states[c.badge].color, fontFamily: "Mono", fontWeight: 600, fontSize: 18, letterSpacing: 3 }}>
              <StateGlyph state={c.badge} color={th.states[c.badge].color} />
              <span>{BADGE[c.badge]}</span>
            </div>
          </div>

          <div style={{ display: "flex", fontFamily: "Mono", fontWeight: 600, fontSize: heroSize, lineHeight: 1, letterSpacing: -6, color: heroColor, marginTop: 14 }}>{c.hero.value}</div>
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 36, lineHeight: 1.1, marginTop: 4, color: th.ink }}>{c.hero.caption}</div>

          <div style={{ display: "flex", gap: 28, marginTop: 26 }}>
            {c.figures.map((f, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 14, color: th.muted }}>{f.label}</span>
                <span style={{ fontFamily: "Mono", fontWeight: 600, fontSize: 30, letterSpacing: -1, color: f.tone && f.tone !== "surface" && f.tone !== "accent" && f.tone !== "muted" ? th.states[f.tone].color : f.tone === "accent" ? th.accent : th.ink }}>
                  {f.value}
                </span>
              </div>
            ))}
          </div>

          {c.pnl ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 20, alignSelf: "flex-start", padding: "10px 16px", borderRadius: 16, background: alpha(th.surface, 0.85), border: `1.5px solid ${th.line}` }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, fontFamily: "Mono", fontWeight: 600, fontSize: 24 }}>
                <span style={{ fontSize: 14, color: th.muted, fontFamily: "Inter", fontWeight: 400 }}>PnL on paper</span>
                <span style={{ color: toneColor(th, c.pnl.paperTone) }}>{c.pnl.paper}</span>
                <span style={{ color: th.muted }}>→</span>
                <span style={{ fontSize: 14, color: th.muted, fontFamily: "Inter", fontWeight: 400 }}>if sold now</span>
                <span style={{ color: toneColor(th, c.pnl.afterTone) }}>{c.pnl.after}</span>
              </div>
              <span style={{ fontSize: 12, color: th.muted, marginTop: 2 }}>{c.pnl.note}</span>
            </div>
          ) : null}

          <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", gap: 4, fontFamily: "Mono", fontSize: 14, color: th.muted }}>
            <span style={{ color: th.ink, fontSize: 15 }}>{c.counts}</span>
            <span style={{ color: th.ink }}>{c.id}</span>
            <span>{c.sourcesLine}</span>
          </div>
        </div>

        <div style={{ position: "absolute", right: 28, top: 26, display: "flex", padding: "6px 14px", borderRadius: 999, background: alpha(th.bg, 0.7), border: `1.5px solid ${alpha(th.accent, 0.5)}`, color: th.accent, fontFamily: "Mono", fontSize: 16 }}>
          thin-ice-phi.vercel.app
        </div>

        {c.sticker && (
          <div style={{ position: "absolute", top: 84, right: 44, display: "flex", flexDirection: "column", alignItems: "center", transform: "rotate(5deg)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.sticker.src} width={116} height={116} style={{ borderRadius: 999, border: `6px solid ${th.sticker}`, boxShadow: "0 10px 28px rgba(11,22,32,0.28)", objectFit: "cover" }} alt="" />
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

function toneColor(th: CardTheme, t: Tone): string {
  if (t === "surface" || t === "muted") return th.ink;
  if (t === "accent") return th.accent;
  return th.states[t].color;
}
