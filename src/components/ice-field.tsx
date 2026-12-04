import type { CSSProperties, ReactNode } from "react";
import { connection } from "next/server";
import { keepText, usd } from "@/lib/format";
import { FIELD_SIZES, FIELD_TOKENS, liveField, type FieldSlab, type LiveField } from "@/lib/hero";
import { ICE_COPY } from "@/lib/ice";
import { fieldHeadline } from "@/lib/field-headline";
import {
  assignSlots,
  breath,
  crackLine,
  entrance,
  floeTransition,
  halfClips,
  needsHalves,
  switchInvite,
  switchLag,
  tremble,
  type FloeTransition,
  type Pt,
} from "@/lib/floe-motion";
import { cleanUntrusted, mintTag, sharedSymbols, symbolKey } from "@/lib/search";
import type { IceState } from "@/lib/types";
import { FieldTabs, type FieldView } from "./field-tabs";
import { STATE_COLOR } from "./ice-slab";

/**
 * The hero: the home page's live ice field as one sea of floes. Every floe is one trending Solana token.
 *  - thickness = what a single live Jupiter sale keeps (the same rule as every slab in the app)
 *  - size      = the token's pool liquidity on CoinGecko (log scale)
 *  - state     = the ice state of that ratio; cracking floes break apart, open water has no floe at all
 * Every sale size is drawn into the same SVG, one layer per size per floe, so switching sizes can crack, sink or
 * mend the same floe (src/lib/floe-motion.ts). Nothing here is decorative: remove the data and the sea is empty.
 */

const W = 640;
const H = 400;
/** The horizon sits high enough that the far row's labels clear the shelf. */
const HORIZON = 80;
/** The top of the viewBox: the empty sky above the far shelf is cut, the title row sits there instead. */
const TOP = 56;

/** Three rows in perspective: the two most-trending tokens in front. */
const ROWS = [
  { y: 336, scale: 1, xs: [0.27, 0.72] },
  { y: 250, scale: 0.78, xs: [0.14, 0.5, 0.86] },
  { y: 148, scale: 0.6, xs: [0.2, 0.52, 0.82] },
];
const PLACES = ROWS.flatMap((r) => r.xs.map((x) => ({ cx: x * W, cy: r.y, scale: r.scale })));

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

const N = 12; // vertices; index 0 = rightmost, N/2 = leftmost, 1..N/2-1 = the front edge

function outline(cx: number, cy: number, rx: number, ry: number, rnd: () => number): Pt[] {
  return Array.from({ length: N }, (_, k) => {
    const a = (k / N) * Math.PI * 2;
    const j = 0.82 + rnd() * 0.3;
    return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j] as Pt;
  });
}

const d = (pts: Pt[]) => `M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z`;
const px = (n: number) => `${n.toFixed(1)}px`;
const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** A floe's side wall: its front edge pushed down by h. */
function sideWall(pts: Pt[], h: number): Pt[] {
  const front = pts.slice(0, N / 2 + 1);
  return [...front, ...[...front].reverse().map(([x, y]) => [x, y + h] as Pt)];
}

/** One extruded floe: side wall (front edge pushed down by h), its submerged part, then the top face. */
function Floe({ pts, h, edge }: { pts: Pt[]; h: number; edge: string }) {
  const front = pts.slice(0, N / 2 + 1);
  const side = sideWall(pts, h);
  const sunk: Pt[] = [...front.map(([x, y]) => [x, y + h * 0.62] as Pt), ...[...front].reverse().map(([x, y]) => [x, y + h] as Pt)];
  return (
    <g>
      <path d={d(side)} fill="var(--color-ice)" stroke={edge} strokeWidth="1.6" strokeLinejoin="round" />
      <path d={d(sunk)} fill="var(--color-sunk)" opacity="0.75" />
      <path d={d(pts)} fill="var(--color-ice-top)" stroke={edge} strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  );
}

interface Place {
  cx: number;
  cy: number;
  scale: number;
}

/** The floe's body for one state: rings (open water), a dashed outline (unmeasured), pieces (cracking) or a whole floe. */
function body(slab: FieldSlab, { cx, cy, scale }: Place, delays: { drift: number }) {
  const rnd = seeded(slab.mint);
  const edge = STATE_COLOR[slab.state];
  const rx = 88 * scale * sizeFactor(slab.liquidityUsd);
  const ry = rx * 0.34;
  const h = thickness(slab.state, slab.ratio) * scale;
  const geo = { rx, ry, h };

  if (slab.state === "open-water") {
    // No floe: only the rings where one went under. The inner ring stays, so open water reads at a glance; the outer
    // two spread from it.
    return {
      geo,
      node: (
        <g fill="none" stroke={edge} strokeWidth="1.4">
          {[1, 0.7].map((k, i) => (
            <ellipse key={k} cx={cx} cy={cy + 4} rx={rx * k} ry={ry * k} opacity={0.6} className="ring" style={{ animationDelay: `${i * 1.65}s` }} />
          ))}
          <ellipse cx={cx} cy={cy + 4} rx={rx * 0.42} ry={ry * 0.42} opacity={0.6} />
        </g>
      ),
    };
  }
  if (slab.state === "unpriced") {
    return { geo, node: <path d={d(outline(cx, cy, rx, ry, rnd))} fill="none" stroke={edge} strokeWidth="1.4" strokeDasharray="5 5" /> };
  }
  if (slab.state === "cracking") {
    // Broken into three pieces drifting apart; the worse the ratio, the wider the leads between them.
    // On first view the pieces start closer together and drift out to these, their drawn places.
    const spread = 0.5 + (1 - Math.max(0, Math.min(1, slab.ratio ?? 0))) * 0.35;
    const pieces = [-1, 0, 1].map((k) => {
      const dx = k * rx * spread + (rnd() - 0.5) * 6;
      const px0 = cx + dx;
      const py = cy + (k === 0 ? 6 : -3) * scale + (rnd() - 0.5) * 4;
      return { dx, pts: outline(px0, py, rx * 0.42, ry * 0.5, rnd), tilt: (rnd() - 0.5) * 10 };
    });
    return {
      geo,
      node: (
        <g>
          {pieces.map((p, i) => (
            <g key={i} className="drift" style={vars({ "--from": px(-p.dx * 0.75), "--delay": `${delays.drift}ms` })}>
              <g transform={`rotate(${p.tilt.toFixed(1)} ${p.pts[0][0].toFixed(1)} ${p.pts[0][1].toFixed(1)})`}>
                <Floe pts={p.pts} h={h} edge={edge} />
              </g>
            </g>
          ))}
        </g>
      ),
    };
  }
  const pts = outline(cx, cy, rx, ry, rnd);
  const cracks = slab.state === "thin" ? 3 : slab.state === "firm" ? 1 : 0;
  return {
    geo,
    silhouette: [d(sideWall(pts, h)), d(pts)],
    node: (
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
    ),
  };
}

interface LayerProps {
  slab: FieldSlab;
  v: number;
  slot: number;
  place: Place;
  others: Array<IceState | null>;
  shared: boolean;
  size: string;
}

/** One sale size's floe in one slot: its own link, label and motion. Only the active size's layer is visible. */
function Layer({ slab, v, slot, place, others, shared, size }: LayerProps) {
  const { cx, cy, scale } = place;
  const edge = STATE_COLOR[slab.state];
  const enter = entrance(slot);
  const { geo, node, silhouette } = body(slab, place, { drift: enter.driftDelay });
  const { rx, ry, h } = geo;
  const { keep } = keepWords(slab);
  // The symbol is untrusted text: cleaned of control, zero-width and bidi characters (as <Untrusted> does), cut by
  // code point so a surrogate pair is never split, and drawn in its own isolated <tspan> so it cannot reorder the
  // mint tag after it. Two trending coins can share a symbol: the first 4 characters of each real mint tell them apart.
  const clean = cleanUntrusted(slab.symbol) || "?";
  const cut = (max: number) => {
    const cps = [...clean];
    return cps.length > max ? `${cps.slice(0, max - 1).join("")}…` : clean;
  };
  const sym = cut(shared ? 8 : 10);
  const label = floeLabel(slab, shared, size);
  const fs = 12 + 7 * scale;

  // Motion from the state: a breath while afloat, a rare tremble while cracking (src/lib/floe-motion.ts).
  const b = breath(slab.state, slot);
  const t = tremble(slab.state, slot);
  const origin = `${px(cx)} ${px(cy + h / 2)}`;
  const inner = t ? (
    <g className="tremble" style={vars({ "--period": `${t.period}ms`, "--phase": `${t.phase}ms`, transformOrigin: origin })}>
      {node}
    </g>
  ) : (
    node
  );

  // The halves a crack splits this floe into: the same drawing, clipped either side of one jagged line. Each half
  // carries the crack as its broken edge, kept inside the floe's outline. The edge scales with the floe like every other
  // stroke here: a non-scaling stroke inside a breathing group stops the browser compositing that breath (measured
  // in headless Edge: about 40% of the main thread busy at idle instead of about 2%).
  let halves: ReactNode = null;
  if (silhouette && needsHalves(slab.state, others)) {
    const line = crackLine(cx, cy - ry * 1.1, cy + ry + h + 2, rx, seeded(`${slab.mint}/split`));
    const clips = halfClips(line, cx, rx);
    const foot = line[line.length - 1];
    const within = `ti-${slot}-${v}-s`;
    const edgeLine = (
      <polyline
        points={line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke={edge}
        strokeWidth="1.2"
        strokeLinejoin="round"
        clipPath={`url(#${within})`}
      />
    );
    halves = [
      <clipPath key="s" id={within}>
        {silhouette.map((p, i) => (
          <path key={i} d={p} />
        ))}
      </clipPath>,
      ...(["l", "r"] as const).map((side) => {
        const id = `ti-${slot}-${v}-${side}`;
        return (
          <g key={side} data-part={`half-${side}`} style={{ transformOrigin: `${px(foot[0])} ${px(foot[1])}` }}>
            <clipPath id={id}>
              <path d={d(side === "l" ? clips.left : clips.right)} />
            </clipPath>
            <g clipPath={`url(#${id})`}>{node}</g>
            {edgeLine}
          </g>
        );
      }),
    ];
  }

  // The drawing is one link for the pointer; keyboard and screen readers reach the same page through FloeKey, in
  // trending order (this layer is painted far row first).
  return (
    <a href={`/t/${slab.mint}`} tabIndex={-1} aria-hidden="true" className="floe-link lyr" data-v={v}>
      <title>{shared ? `${label} Mint: ${slab.mint}` : label}</title>
      <g className="surface" style={vars({ "--delay": `${enter.delay}ms`, "--k": scale })}>
        <g
          className={b ? "breath" : undefined}
          style={b ? vars({ "--amp": px(b.amp * scale), "--rock": `${b.rock}deg`, "--period": `${b.period}ms`, "--phase": `${b.phase}ms`, transformOrigin: origin }) : undefined}
        >
          <g data-part="whole" style={{ transformOrigin: origin }}>
            {inner}
          </g>
          {halves}
        </g>
      </g>
      <g data-part="label">
        <g className="label-in" style={vars({ "--delay": `${enter.labelDelay}ms` })}>
          {/* On phones the labels grow about their foot (--label-zoom, globals.css). */}
          <g className="label-zoom" style={{ transformOrigin: `${px(cx)} ${px(cy - ry - 4)}` }}>
            <text x={cx} y={cy - ry - 8 - fs * 1.15} textAnchor="middle" direction="ltr" fontSize={fs.toFixed(2)} fontWeight={600} fill="var(--color-ink)" fontFamily="var(--font-sans)">
              <tspan style={{ unicodeBidi: "isolate" }}>{sym}</tspan>
              {shared && <tspan> · {mintTag(slab.mint)}</tspan>}
            </text>
            <text x={cx} y={cy - ry - 8} textAnchor="middle" fontSize={(fs * 0.82).toFixed(2)} fill={edge} fontFamily="var(--font-mono)">
              {ICE_COPY[slab.state].glyph}{" "}
              {keep.startsWith("keeps ") ? (
                <>
                  {/* The caption explains the number; phones drop the word to keep the label large. */}
                  <tspan className="keep-word">keeps </tspan>
                  {keep.slice(6)}
                </>
              ) : (
                keep
              )}
            </text>
          </g>
        </g>
      </g>
    </a>
  );
}

/**
 * What a floe keeps, in words. Same rounding rule as everywhere else (src/lib/format.ts keepText). On the floe itself a
 * quote above the screen price is shortened to "100%+" to fit; the link's label carries the full wording. A coin
 * Jupiter found no route for has no percentage to show (hero.ts stores ratio 0 for it).
 */
function keepWords(slab: FieldSlab): { full: string; keep: string } {
  const noRoute = slab.state === "open-water" && slab.outUsd === 0;
  const full = noRoute ? "no sell route" : slab.ratio === null ? "not measured" : `keeps ${keepText(slab.ratio)}`;
  return { full, keep: !noRoute && slab.ratio !== null && slab.ratio > 1.005 ? "keeps 100%+" : full };
}

/** What a floe's link says: the coin, the sale, what it keeps and its ice state. */
function floeLabel(slab: FieldSlab, shared: boolean, size: string): string {
  const keepFull = keepWords(slab).full;
  const clean = cleanUntrusted(slab.symbol) || "?";
  const cps = [...clean];
  const name = cps.length > 10 ? `${cps.slice(0, 9).join("")}…` : clean;
  return `${shared ? `${name}, address starting ${mintTag(slab.mint)}` : name}: a ${size} sale ${keepFull}, ${ICE_COPY[slab.state].label}. Open the token page.`;
}

/**
 * The keyboard and screen-reader way into a floe, in trending order. It draws nothing but its focus ring: a rounded
 * box around the floe and its label. The pointer goes to the drawing (Layer) instead.
 */
function FloeKey({ slab, v, place, shared, size }: { slab: FieldSlab; v: number; place: Place; shared: boolean; size: string }) {
  const { cx, cy, scale } = place;
  const rx = 88 * scale * sizeFactor(slab.liquidityUsd);
  const ry = rx * 0.34;
  const h = thickness(slab.state, slab.ratio) * scale;
  const fs = 12 + 7 * scale;
  const top = cy - ry - 8 - fs * 2.1;
  return (
    <a href={`/t/${slab.mint}`} aria-label={floeLabel(slab, shared, size)} className="floe-key lyr" data-v={v}>
      <rect x={cx - rx - 6} y={top} width={rx * 2 + 12} height={cy + ry + h + 6 - top} rx={10} fill="none" vectorEffect="non-scaling-stroke" />
    </a>
  );
}

/** Water lines closer together toward the horizon. Still water: only open-water rings move. */
function Sea() {
  const lines = Array.from({ length: 11 }, (_, k) => HORIZON + (H - HORIZON) * Math.pow((k + 1) / 11, 1.7));
  return (
    <g aria-hidden="true">
      <rect x="0" y={HORIZON} width={W} height={H - HORIZON} fill="var(--color-sunk)" />
      <g stroke="var(--color-line-strong)" fill="none" opacity="0.28">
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

const VIEWBOX = `0 ${TOP} ${W} ${H - TOP}`;

/**
 * All sale sizes in one sea: one slot per coin, one layer per size in each slot. Also returns, per sale size, the line
 * inviting the switch to the next size, counted from the transitions that switch will play.
 */
function sea(fields: LiveField[]): { svg: ReactNode; invites: string[] } {
  const lists = fields.map((f) => f.slabs.slice(0, FIELD_TOKENS));
  const slots = assignSlots(
    lists.map((l) => l.map((s) => s.mint)),
    Math.min(FIELD_TOKENS, PLACES.length),
  );
  const bySlot = slots.map((mints) => mints.map((m, v) => (m === null ? null : (lists[v].find((s) => s.mint === m) ?? null))));
  const shared = lists.map((l) => sharedSymbols(l));
  const sizes = fields.map((f) => usd(f.saleUsd, { compact: true }));
  const placed = bySlot.map((slabs, i) => ({ slabs, i, place: PLACES[i] }));
  const invites = fields.map((f, v) => {
    const n = (v + 1) % fields.length;
    const kinds: FloeTransition[] = slots.map((mints, i) =>
      floeTransition(bySlot[i][v]?.state ?? null, bySlot[i][n]?.state ?? null, mints[v] !== null && mints[v] === mints[n]),
    );
    return switchInvite(kinds, sizes[n], fields[n].saleUsd > f.saleUsd);
  });
  const svg = (
    <svg viewBox={VIEWBOX} className="block w-full h-auto" role="group" aria-label="Live ice field: trending Solana tokens drawn as ice floes">
      <Sea />
      {/* Painter's order: far row first. */}
      {[...placed].reverse().map(({ slabs, i, place }) => {
        const states = slabs.map((s) => s?.state ?? null);
        const mints = slots[i];
        const same = mints.every((m) => m === mints[0]);
        const data: Record<string, string> = {};
        states.forEach((s, v) => (data[`data-s${v}`] = s ?? "none"));
        return (
          <g key={mints.find(Boolean) ?? i} data-slot={i} data-k={place.scale} data-same={same ? "1" : "0"} style={vars({ "--lag": `${switchLag(i)}ms` })} {...data}>
            {slabs.map((slab, v) =>
              slab ? (
                <Layer
                  key={v}
                  slab={slab}
                  v={v}
                  slot={i}
                  place={place}
                  others={states.filter((_, j) => j !== v)}
                  shared={shared[v].has(symbolKey(slab.symbol))}
                  size={sizes[v]}
                />
              ) : null,
            )}
          </g>
        );
      })}
      {/* Keyboard and screen-reader order: trending order, after the drawing. */}
      <g>
        {placed.map(({ slabs, i, place }) =>
          slabs.map((slab, v) =>
            slab ? <FloeKey key={`${i}-${v}`} slab={slab} v={v} place={place} shared={shared[v].has(symbolKey(slab.symbol))} size={sizes[v]} /> : null,
          ),
        )}
      </g>
    </svg>
  );
  return { svg, invites };
}

function view(field: LiveField, invite: string): FieldView {
  const slabs = field.slabs.slice(0, FIELD_TOKENS);
  const size = usd(field.saleUsd, { compact: true });
  const time = field.generatedAt.slice(11, 16);
  return {
    key: String(field.saleUsd),
    label: `${size} sale`,
    invite,
    headline: fieldHeadline(slabs, size),
    note: `Top ${slabs.length} trending Solana tokens on CoinGecko (24\u00a0h) · each ice floe is one coin: thicker = more of a ${size} sale you'd keep, bigger = more money in its trading pools · ${time} UTC`,
  };
}

export async function IceField() {
  await connection();
  const settled = await Promise.allSettled(FIELD_SIZES.map((s) => liveField(s)));
  const fields = settled.flatMap((f) => (f.status === "fulfilled" && f.value.slabs.length > 0 ? [f.value] : []));
  if (fields.length === 0) {
    return (
      <figure className="rounded-card border border-line bg-snow overflow-hidden">
        <FieldTitle />
        <svg viewBox={VIEWBOX} className="block w-full h-auto" aria-hidden="true">
          <Sea />
        </svg>
        <figcaption className="border-t border-line bg-surface px-4 py-3 text-small text-muted">
          The live field couldn&apos;t load right now: CoinGecko or Jupiter may be busy. Paste an address, it still works.
        </figcaption>
      </figure>
    );
  }
  const { svg, invites } = sea(fields);
  return <FieldTabs views={fields.map((f, i) => view(f, invites[i]))} svg={svg} title={<FieldTitle />} />;
}

/** The field's own title, shared by the live field, its skeleton and its error state. */
function FieldTitle() {
  return (
    <h2 id="ice-now" className="font-display text-title leading-none text-ink">
      The ice right now
    </h2>
  );
}

/** What a visitor without JavaScript sees in place of the field (the live quotes stream in through it). */
const NO_SCRIPT = "The live ice field needs JavaScript: it streams in once eight live quotes are back. Turn JavaScript on to see it.";

export function IceFieldSkeleton() {
  return (
    <figure className="rounded-card border border-line bg-snow overflow-hidden" aria-busy="true">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-3">
        <FieldTitle />
        <span className="skeleton h-[42px] w-52 rounded-pill" />
      </div>
      <p className="field-invite px-4 pt-1" />
      <p className="sr-only" role="status">
        Quoting trending tokens…
      </p>
      <svg viewBox={VIEWBOX} className="block w-full h-auto" aria-hidden="true">
        <Sea />
      </svg>
      <figcaption className="field-caption border-t border-line bg-surface px-4 py-3">
        <p className="skeleton h-4 w-3/4 rounded" />
        <p className="skeleton mt-2 h-3 w-full rounded" />
        {/* The field streams in with JavaScript. Without it, say so instead of placeholders that never fill. */}
        <noscript>
          <style>{".skeleton{display:none}"}</style>
          <span className="text-small text-muted">{NO_SCRIPT}</span>
        </noscript>
      </figcaption>
    </figure>
  );
}
