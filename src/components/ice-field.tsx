import { connection } from "next/server";
import { keepText, usd } from "@/lib/format";
import { FIELD_SIZES, FIELD_TOKENS, liveField, type FieldSlab, type LiveField } from "@/lib/hero";
import { ICE_COPY } from "@/lib/ice";
import { fieldHeadline } from "@/lib/field-headline";
import { cleanUntrusted, mintTag, sharedSymbols, symbolKey } from "@/lib/search";
import type { IceState } from "@/lib/types";
import { FieldTabs, type FieldView } from "./field-tabs";
import { STATE_COLOR } from "./ice-slab";

/**
 * The hero: the home page's live ice field as one sea of floes. Every floe is one trending Solana token.
 *  - thickness = what a single live $10k Jupiter sale keeps (the same rule as every slab in the app)
 *  - size      = the token's pool liquidity on CoinGecko (log scale)
 *  - state     = the ice state of that ratio; cracking floes break apart, open water has no floe at all
 * Nothing here is decorative: remove the data and the sea is empty.
 */

const W = 640;
const H = 400;
const HORIZON = 92;

/** Three rows in perspective: the two most-trending tokens in front. */
const ROWS = [
  { y: 345, scale: 1, xs: [0.27, 0.72] },
  { y: 250, scale: 0.78, xs: [0.15, 0.5, 0.85] },
  { y: 148, scale: 0.6, xs: [0.2, 0.52, 0.82] },
];

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Floe thickness in px at scale 1, from the exit ratio. Mirrors IceSlab's rule. */
function thickness(state: IceState, ratio: number | null): number {
  const r = Math.max(0, Math.min(1, ratio ?? 0));
  if (state === "solid") return 26;
  if (state === "firm") return 17 + r * 5;
  if (state === "thin") return 8 + r * 7;
  if (state === "cracking") return 5 + r * 5;
  return 0;
}

/** Floe width from pool liquidity: $100k → 1×, each 10× more liquidity → +14%. */
function sizeFactor(liquidityUsd: number | null): number {
  if (liquidityUsd === null || !(liquidityUsd > 0)) return 0.85;
  return Math.max(0.7, Math.min(1.2, 1 + 0.14 * Math.log10(liquidityUsd / 1e5)));
}

type Pt = [number, number];
const N = 12; // vertices; index 0 = rightmost, N/2 = leftmost, 1..N/2-1 = the front edge

function outline(cx: number, cy: number, rx: number, ry: number, rnd: () => number): Pt[] {
  return Array.from({ length: N }, (_, k) => {
    const a = (k / N) * Math.PI * 2;
    const j = 0.82 + rnd() * 0.3;
    return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j] as Pt;
  });
}

const d = (pts: Pt[]) => `M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z`;

/** One extruded floe: side wall (front edge pushed down by h), its submerged part, then the top face. */
function Floe({ pts, h, edge }: { pts: Pt[]; h: number; edge: string }) {
  const front = pts.slice(0, N / 2 + 1);
  const side: Pt[] = [...front, ...[...front].reverse().map(([x, y]) => [x, y + h] as Pt)];
  const sunk: Pt[] = [...front.map(([x, y]) => [x, y + h * 0.62] as Pt), ...[...front].reverse().map(([x, y]) => [x, y + h] as Pt)];
  return (
    <g>
      <path d={d(side)} fill="var(--color-ice)" stroke={edge} strokeWidth="1.6" strokeLinejoin="round" />
      <path d={d(sunk)} fill="var(--color-sunk)" opacity="0.75" />
      <path d={d(pts)} fill="var(--color-ice-top)" stroke={edge} strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  );
}

function FloeFor({ slab, cx, cy, scale, index, shared, size }: { slab: FieldSlab; cx: number; cy: number; scale: number; index: number; shared: boolean; size: string }) {
  const rnd = seeded(slab.mint);
  const edge = STATE_COLOR[slab.state];
  const rx = 80 * scale * sizeFactor(slab.liquidityUsd);
  const ry = rx * 0.34;
  const h = thickness(slab.state, slab.ratio) * scale;
  // Same rounding rule as everywhere else (src/lib/format.ts keepText). On the floe itself a quote above the screen
  // price is shortened to "100%+" to fit; the link's label carries the full wording.
  // A coin Jupiter found no route for has no percentage to show (hero.ts stores ratio 0 for it).
  const noRoute = slab.state === "open-water" && slab.outUsd === 0;
  const keepFull = noRoute ? "no sell route" : slab.ratio === null ? "not measured" : `keeps ${keepText(slab.ratio)}`;
  const keep = !noRoute && slab.ratio !== null && slab.ratio > 1.005 ? "keeps 100%+" : keepFull;
  // The symbol is untrusted text: cleaned of control, zero-width and bidi characters (as <Untrusted> does), cut by
  // code point so a surrogate pair is never split, and drawn in its own isolated <tspan> so it cannot reorder the
  // mint tag after it. Two trending coins can share a symbol: the first 4 characters of each real mint tell them apart.
  const clean = cleanUntrusted(slab.symbol) || "?";
  const cut = (max: number) => {
    const cps = [...clean];
    return cps.length > max ? `${cps.slice(0, max - 1).join("")}…` : clean;
  };
  const sym = cut(shared ? 8 : 10);
  const label = `${shared ? `${cut(10)}, address starting ${mintTag(slab.mint)}` : sym}: a ${size} sale ${keepFull}, ${ICE_COPY[slab.state].label}. Open the token page.`;
  const fs = 12 + 7 * scale;

  let body: React.ReactNode;
  if (slab.state === "open-water") {
    // No floe: only the rings where one went under.
    body = (
      <g fill="none" stroke={edge} strokeWidth="1.4">
        {[1, 0.7, 0.42].map((k, i) => (
          <ellipse key={i} cx={cx} cy={cy + 4} rx={rx * k} ry={ry * k} opacity={0.35 + i * 0.25} className="ring" style={{ animationDelay: `${i * 0.9}s` }} />
        ))}
      </g>
    );
  } else if (slab.state === "unpriced") {
    body = <path d={d(outline(cx, cy, rx, ry, rnd))} fill="none" stroke={edge} strokeWidth="1.4" strokeDasharray="5 5" />;
  } else if (slab.state === "cracking") {
    // Broken into three pieces drifting apart; the worse the ratio, the wider the leads between them.
    const spread = 0.5 + (1 - Math.max(0, Math.min(1, slab.ratio ?? 0))) * 0.35;
    const pieces = [-1, 0, 1].map((k) => {
      const px = cx + k * rx * spread + (rnd() - 0.5) * 6;
      const py = cy + (k === 0 ? 6 : -3) * scale + (rnd() - 0.5) * 4;
      return { pts: outline(px, py, rx * 0.42, ry * 0.5, rnd), tilt: (rnd() - 0.5) * 10 };
    });
    body = (
      <g>
        {pieces.map((p, i) => (
          <g key={i} transform={`rotate(${p.tilt.toFixed(1)} ${p.pts[0][0].toFixed(1)} ${p.pts[0][1].toFixed(1)})`}>
            <Floe pts={p.pts} h={h} edge={edge} />
          </g>
        ))}
      </g>
    );
  } else {
    const pts = outline(cx, cy, rx, ry, rnd);
    const cracks = slab.state === "thin" ? 3 : slab.state === "firm" ? 1 : 0;
    body = (
      <g>
        <Floe pts={pts} h={h} edge={edge} />
        {Array.from({ length: cracks }, (_, i) => {
          const x = cx + (rnd() - 0.5) * rx * 1.1;
          const y = cy + (rnd() - 0.5) * ry * 0.8;
          const dx = (rnd() - 0.5) * rx * 0.5;
          return (
            <path
              key={i}
              d={`M ${(x - dx).toFixed(1)} ${(y - ry * 0.45).toFixed(1)} L ${(x + dx * 0.2).toFixed(1)} ${y.toFixed(1)} L ${(x + dx).toFixed(1)} ${(y + ry * 0.5).toFixed(1)}`}
              fill="none"
              stroke={edge}
              strokeWidth={slab.state === "firm" ? 1 : 1.6}
              opacity={slab.state === "firm" ? 0.55 : 1}
            />
          );
        })}
      </g>
    );
  }

  const bobClass = slab.state === "cracking" ? "bob bob-alarm" : slab.state === "open-water" ? undefined : "bob";
  return (
    <a href={`/t/${slab.mint}`} aria-label={label} className="floe-link">
      <title>{shared ? `${label} Mint: ${slab.mint}` : label}</title>
      <g className={bobClass} style={{ animationDelay: `${(index * 0.37) % 2}s` }}>
        {body}
      </g>
      <text x={cx} y={cy - ry - 8 - fs * 1.05} textAnchor="middle" direction="ltr" fontSize={fs} fontWeight={600} fill="var(--color-ink)" fontFamily="var(--font-sans)">
        <tspan style={{ unicodeBidi: "isolate" }}>{sym}</tspan>
        {shared && <tspan> · {mintTag(slab.mint)}</tspan>}
      </text>
      <text x={cx} y={cy - ry - 8} textAnchor="middle" fontSize={fs * 0.82} fill={edge} fontFamily="var(--font-mono)">
        {ICE_COPY[slab.state].glyph} {keep}
      </text>
    </a>
  );
}

/** Water lines closer together toward the horizon. */
function Sea() {
  const lines = Array.from({ length: 11 }, (_, k) => HORIZON + (H - HORIZON) * Math.pow((k + 1) / 11, 1.7));
  return (
    <g>
      <rect x="0" y={HORIZON} width={W} height={H - HORIZON} fill="var(--color-sunk)" />
      <g stroke="var(--color-line-strong)" fill="none" opacity="0.28" className="ripple">
        {lines.map((y, k) => (
          <path key={k} d={`M -20 ${y.toFixed(1)} ${Array.from({ length: 14 }, () => `q 12 ${-1 - k * 0.25} 24 0 t 24 0`).join(" ")}`} strokeWidth={0.6 + k * 0.08} />
        ))}
      </g>
      {/* The far shelf on the horizon. */}
      <path
        d={`M 0 ${HORIZON} L 0 ${HORIZON - 6} L 70 ${HORIZON - 9} L 120 ${HORIZON - 4} L 210 ${HORIZON - 12} L 290 ${HORIZON - 7} L 360 ${HORIZON - 10} L 455 ${HORIZON - 3} L 540 ${HORIZON - 11} L ${W} ${HORIZON - 5} L ${W} ${HORIZON} Z`}
        fill="var(--color-deep)"
      />
      <line x1="0" y1={HORIZON} x2={W} y2={HORIZON} stroke="var(--color-line-strong)" strokeWidth="1" opacity="0.6" />
    </g>
  );
}

function view(field: LiveField): FieldView {
  const slabs = field.slabs.slice(0, FIELD_TOKENS);
  const placed: Array<{ slab: FieldSlab; cx: number; cy: number; scale: number }> = [];
  let i = 0;
  for (const row of ROWS) {
    for (const x of row.xs) {
      const slab = slabs[i++];
      if (slab) placed.push({ slab, cx: x * W, cy: row.y, scale: row.scale });
    }
  }
  const size = usd(field.saleUsd, { compact: true });
  const time = field.generatedAt.slice(11, 16);
  const n = slabs.length;
  const shared = sharedSymbols(slabs);
  return {
    key: String(field.saleUsd),
    label: `${size} sale`,
    headline: fieldHeadline(slabs, size),
    note: `Top ${n} trending Solana tokens on CoinGecko (24 h) · each ice floe is one coin: thicker = more of a ${size} sale you'd keep, bigger = more money in its trading pools · ${time} UTC`,
    svg: (
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" role="group" aria-label={`Live ice field for a ${size} sale: trending Solana tokens drawn as ice floes`}>
        <Sea />
        {/* Painter's order: far row first. */}
        {[...placed].reverse().map((p) => (
          <FloeFor key={p.slab.mint} {...p} index={placed.indexOf(p)} shared={shared.has(symbolKey(p.slab.symbol))} size={size} />
        ))}
      </svg>
    ),
  };
}

export async function IceField() {
  await connection();
  const fields = await Promise.allSettled(FIELD_SIZES.map((s) => liveField(s)));
  const views = fields.flatMap((f) => (f.status === "fulfilled" && f.value.slabs.length > 0 ? [view(f.value)] : []));
  if (views.length === 0) {
    return (
      <figure className="rounded-card border border-line bg-snow overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" aria-hidden="true">
          <Sea />
        </svg>
        <figcaption className="border-t border-line bg-surface px-4 py-3 text-small text-muted">
          The live field couldn&apos;t load right now: CoinGecko or Jupiter may be busy. Paste an address, it still works.
        </figcaption>
      </figure>
    );
  }
  return <FieldTabs views={views} />;
}

export function IceFieldSkeleton() {
  return (
    <figure className="rounded-card border border-line bg-snow overflow-hidden" aria-busy="true">
      <p className="sr-only" role="status">
        Quoting trending tokens…
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto" aria-hidden="true">
        <Sea />
      </svg>
      <figcaption className="border-t border-line bg-surface px-4 py-3">
        <p className="skeleton h-4 w-3/4 rounded" />
        <p className="skeleton mt-2 h-3 w-full rounded" />
      </figcaption>
    </figure>
  );
}
