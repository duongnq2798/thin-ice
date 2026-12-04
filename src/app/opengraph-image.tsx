import { ImageResponse } from "next/og";
import { homeCardData } from "@/lib/home-card-data";
import type { HomeCardModel } from "@/lib/home-card";
import { ogFonts } from "@/lib/og-fonts";

/**
 * The site's share card (every page without its own card inherits it; /w and /t keep their per-report cards).
 * One idea: a $10,000 sale on screen next to what one live Jupiter quote pays, drawn as a thick floe next to a thin,
 * cracked one. The numbers are the home page's own live field; without them the card asks the question instead.
 */

export const alt =
  "Thin Ice: what a Solana token shows on screen next to what a live sell quote really pays, drawn as a thick ice floe beside a thin, cracked one.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const W = 1200;
const H = 630;
const PAD = 60;
const WATER_Y = 470;
/** Left edges of the two floes (148 px wide plus a 24 px side face: the right one ends at the 60 px safe margin). */
const FLOE_A = 772;
const FLOE_B = 968;
/** Headline size: big enough to read at ~500 px wide, small enough to leave air before the left floe. */
const HEAD = 108;

/** Polar-night palette: the "night" share-card theme (src/lib/card-themes.ts), all text >= 4.5:1 on BG, SKY_LOW and WATER. */
const BG = "#0b1620";
const WATER = "#0e3148";
const SKY_LOW = "#15304a";
const INK = "#eef3f7";
const MUTED = "#a7b6c3";
const ACCENT = "#86c8f0";
const LINE = "#4a7290";
const CRACK = "#1c3a50";
const ICE_FRONT = "#cfe3f0";
const ICE_TOP = "#f2f8fc";
const ICE_SIDE = "#8fb3ca";
const WARM = { thin: "#f3b860", cracking: "#ff9580" } as const;

const HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "thin-ice-phi.vercel.app";

export default async function Image() {
  const card = await homeCardData();
  // The quote number and the sold floe share the state colour; the concept card uses the headline's amber.
  const warm = card.kind === "live" && card.state !== "thin" ? WARM.cracking : WARM.thin;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: BG,
          // A cold glow behind the floes and a sky that lightens toward the horizon. Decoration only, no data.
          backgroundImage: `radial-gradient(circle at 80% 66%, rgba(134,200,240,0.30), rgba(134,200,240,0) 48%), linear-gradient(180deg, ${BG} 0%, ${SKY_LOW} 74%)`,
          fontFamily: "Inter",
          color: INK,
        }}
      >
        <Scene ratio={card.kind === "live" ? card.drawRatio : 0.5} edge={warm} />

        <div style={{ position: "absolute", left: PAD, top: PAD, display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="52" height="52" viewBox="0 0 28 28">
            <path d="M3 20.5 L25 20.5 L23 24 L5 24 Z" fill={ACCENT} />
            <path d="M5 14 L23 14 L21.5 17.5 L6.5 17.5 Z" fill={ACCENT} opacity="0.8" />
            <path d="M7 7.5 L13 7.5 L12 11 L8 11 Z M14.5 7.5 L21 7.5 L20 11 L13.6 11 Z" fill={ACCENT} opacity="0.6" />
          </svg>
          <span style={{ fontFamily: "Serif", fontSize: 44, lineHeight: 1 }}>Thin Ice</span>
        </div>

        <FloeLabel x={FLOE_A + 74} text="SCREEN" />
        <FloeLabel x={FLOE_B + 74} text="SELL" />

        {card.kind === "live" ? <LiveText card={card} warm={warm} /> : <ConceptText />}

        <div style={{ position: "absolute", left: PAD, top: 528, display: "flex", alignItems: "baseline", fontSize: 22 }}>
          <span style={{ fontWeight: 600, color: INK }}>{HOST}</span>
          <span style={{ color: MUTED, marginLeft: 14 }}>Data by CoinGecko API</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: await ogFonts(),
      headers: {
        "cache-control":
          card.kind === "live" ? "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" : "public, max-age=60, s-maxage=60",
      },
    },
  );
}

function LiveText({ card, warm }: { card: Extract<HomeCardModel, { kind: "live" }>; warm: string }) {
  return (
    <div style={{ position: "absolute", left: PAD, top: 126, width: 700, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: HEAD, lineHeight: 0.98, letterSpacing: -2.5 }}>
        <span>{card.screenText} on screen.</span>
        <span style={{ display: "flex", flexWrap: "wrap" }}>
          <span style={{ color: warm, marginRight: 24 }}>{card.paysText}</span>
          <span>if you sell.</span>
        </span>
      </div>
      <span style={{ marginTop: 28, fontSize: 27, color: MUTED }}>
        Live Jupiter quote · {card.symbol} · {card.day}
      </span>
    </div>
  );
}

/** A small caption in the water under a floe, centred on x. */
function FloeLabel({ x, text }: { x: number; text: string }) {
  return (
    <div style={{ position: "absolute", left: x - 80, top: 540, width: 160, display: "flex", justifyContent: "center", fontFamily: "Mono", fontSize: 17, letterSpacing: 2, color: MUTED }}>
      {text}
    </div>
  );
}

function ConceptText() {
  return (
    <div style={{ position: "absolute", left: PAD, top: 126, width: 700, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", flexDirection: "column", fontFamily: "Serif", fontSize: HEAD, lineHeight: 0.98, letterSpacing: -2.5 }}>
        <span>What would it</span>
        <span style={{ color: WARM.thin }}>really sell for?</span>
      </div>
      <span style={{ marginTop: 28, fontSize: 27, color: MUTED }}>The screen price next to a live Jupiter sell quote</span>
    </div>
  );
}

/**
 * Two floes on one waterline. Left: the screen value, full thickness. Right: what selling pays, its thickness the
 * quote's share of the screen value, cracked, under the dashed outline of the ice it was supposed to be.
 */
function Scene({ ratio, edge }: { ratio: number; edge: string }) {
  const FULL = 236; // a floe's total thickness at 100% kept
  const ABOVE = 0.72; // share of a floe above the waterline
  const w = 148;
  const dx = 24;
  const dy = -17;
  const ax = FLOE_A;
  const bx = FLOE_B;
  const topOf = (t: number) => WATER_Y - t * ABOVE;
  const bottomOf = (t: number) => WATER_Y + t * (1 - ABOVE);
  const fullTop = topOf(FULL);
  const t = Math.max(14, FULL * ratio);
  const bTop = topOf(t);
  const bBottom = bottomOf(t);
  // A fracture, not a glyph: it starts inside the top face, runs down the front in uneven steps, and splits once.
  const cx = bx + w * 0.56;
  const crackPts: Array<[number, number]> = [
    [cx + dx * 0.3, bTop + dy * 0.3],
    [cx, bTop],
    [cx - 5, bTop + t * 0.18],
    [cx + 4, bTop + t * 0.34],
    [cx - 3, bTop + t * 0.55],
    [cx + 5, bTop + t * 0.78],
    [cx + 1, bBottom],
  ];
  const crackPath = (shift: number) => "M " + crackPts.map(([x, y]) => `${x + shift} ${y}`).join(" L ");
  const [jx, jy] = crackPts[3];
  const branch = `M ${jx} ${jy} L ${jx + 11} ${jy + t * 0.09} L ${jx + 19} ${jy + t * 0.13}`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      {floe({ x: ax, w, top: fullTop, bottom: bottomOf(FULL), dx, dy, edge: ICE_SIDE })}
      {/* The ice the screen promised: outline only. */}
      <path
        d={`M ${bx} ${bTop} L ${bx} ${fullTop} L ${bx + dx} ${fullTop + dy} L ${bx + w + dx} ${fullTop + dy} L ${bx + w + dx} ${bTop + dy} M ${bx} ${fullTop} L ${bx + w} ${fullTop} L ${bx + w} ${bTop}`}
        fill="none"
        stroke={MUTED}
        strokeWidth="2"
        strokeDasharray="7 8"
        opacity="0.7"
      />
      {floe({ x: bx, w, top: bTop, bottom: bBottom, dx, dy, edge })}
      <path d={crackPath(2)} fill="none" stroke={ICE_TOP} strokeWidth="1.5" strokeLinejoin="round" />
      <path d={crackPath(0)} fill="none" stroke={CRACK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <path d={branch} fill="none" stroke={CRACK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {/* Water over the submerged parts, then the waterline. */}
      <rect x="0" y={WATER_Y} width={W} height={H - WATER_Y} fill={WATER} opacity="0.9" />
      <line x1="0" y1={WATER_Y} x2={W} y2={WATER_Y} stroke={LINE} strokeWidth="2" />
    </svg>
  );
}

/** Satori only takes intrinsic elements inside <svg>, so this is a plain function, not a component. */
function floe({ x, w, top, bottom, dx, dy, edge }: { x: number; w: number; top: number; bottom: number; dx: number; dy: number; edge: string }) {
  return (
    <g>
      <path d={`M ${x + w} ${top} L ${x + w + dx} ${top + dy} L ${x + w + dx} ${bottom + dy} L ${x + w} ${bottom} Z`} fill={ICE_SIDE} />
      <path d={`M ${x} ${top} L ${x + dx} ${top + dy} L ${x + w + dx} ${top + dy} L ${x + w} ${top} Z`} fill={ICE_TOP} />
      <rect x={x} y={top} width={w} height={bottom - top} fill={ICE_FRONT} />
      <path
        d={`M ${x} ${bottom} L ${x} ${top} L ${x + dx} ${top + dy} L ${x + w + dx} ${top + dy} L ${x + w + dx} ${bottom + dy} L ${x + w} ${bottom} Z M ${x} ${top} L ${x + w} ${top} L ${x + w} ${bottom}`}
        fill="none"
        stroke={edge}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </g>
  );
}
