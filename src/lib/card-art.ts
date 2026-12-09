import type { IceState } from "./types";

/**
 * The share card's ice field: up to five floes drawn from real quotes. Pure geometry, no colours.
 *
 * Meaning (same as the page): a floe's thickness above the water is the share of its screen value a sale of all of it
 * keeps (Jupiter quote ÷ CoinGecko value); its width is the position's size (log scale). Below firm ice a crack runs
 * across the top; Cracking breaks into shards; Open water has no floe, only ripples; Not measured is a dashed ring.
 */

export interface FloeInput {
  key: string;
  state: IceState;
  /** Quote ÷ screen value, clamped to 0..1 for drawing. */
  ratio: number;
  /** Position size (USD) or sale size; only its rank and log share matter. */
  weight: number;
}

export type Pt = [number, number];

export interface FloeGeom {
  key: string;
  state: IceState;
  /** Waterline centre. */
  cx: number;
  wy: number;
  scale: number;
  /** Empty for open water and not measured. */
  top: Pt[];
  side: Pt[];
  /** The side split into faces (alternating shade), front edge left to right. */
  facets: Pt[][];
  reflection: Pt[];
  crack: Pt[] | null;
  shards: Array<{ top: Pt[]; side: Pt[] }>;
  ripples: Array<{ rx: number; ry: number }>;
  dashed: { rx: number; ry: number } | null;
  /** Label anchor (centre of the label's top edge). */
  label: { x: number; y: number };
}

/** Art box the slots are laid out in. */
export const ART = { width: 600, height: 630, horizon: 300 } as const;

/** Depth slots, front first: the largest position takes slot 0. Chosen so labels sit on open water. */
const SLOTS: Array<{ cx: number; wy: number; scale: number }> = [
  { cx: 320, wy: 492, scale: 1 },
  { cx: 118, wy: 405, scale: 0.66 },
  { cx: 522, wy: 412, scale: 0.6 },
  { cx: 250, wy: 334, scale: 0.42 },
  { cx: 400, wy: 322, scale: 0.38 },
];

export const MAX_FLOES = SLOTS.length;
const BASE_W = 130;
const EXTRA_W = 110;
const MIN_T = 8;
const EXTRA_T = 78;

/** Deterministic 0..1 noise from a string (so a card redraws identically for the same report). */
function noise(seed: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967295;
}

/** Thickness above the water for a ratio at a scale. Monotonic in ratio. */
export function thickness(ratio: number, scale: number): number {
  const r = Math.max(0, Math.min(1, ratio));
  return scale * (MIN_T + EXTRA_T * r);
}

/** Half-depth of a floe's top face for a width. */
export const depthOf = (w: number) => w * 0.14;

function body(cx: number, wy: number, w: number, t: number, seed: string): { top: Pt[]; side: Pt[]; facets: Pt[][]; reflection: Pt[] } {
  const rx = w / 2;
  const ry = depthOf(w);
  const yTop = wy - t;
  // 14 points round an ellipse, jagged like broken ice, starting at the left (180°) and going over the back.
  const n = 14;
  const top: Pt[] = [];
  for (let k = 0; k < n; k++) {
    const a = Math.PI + ((k + (k % 2 ? 0.18 : -0.12)) * 2 * Math.PI) / n;
    const j = k === 0 || k === n / 2 ? 1 : 0.74 + 0.26 * noise(seed, k);
    top.push([cx + rx * j * Math.cos(a), yTop + ry * j * Math.sin(a)]);
  }
  // Front edge: points with y at or below the centre line, left to right.
  const front = top.filter(([, y]) => y >= yTop - 0.01).sort((p, q) => p[0] - q[0]);
  const side: Pt[] = [...front, ...[...front].reverse().map(([x, y]): Pt => [x, y + t])];
  const facets: Pt[][] = [];
  for (let k = 0; k + 1 < front.length; k++) {
    const [a, b] = [front[k], front[k + 1]];
    // Facets end at slightly different depths, so the side reads as broken ice, not a cylinder.
    const da = t * (k === 0 ? 1 : 0.9 + 0.1 * noise(seed, 20 + k));
    const db = t * (k + 2 === front.length ? 1 : 0.9 + 0.1 * noise(seed, 21 + k));
    facets.push([a, b, [b[0], b[1] + db], [a[0], a[1] + da]]);
  }
  const depth = Math.max(4, t * 0.7);
  const reflection: Pt[] = [...front.map(([x, y]): Pt => [x, y + t]), ...[...front].reverse().map(([x, y]): Pt => [x * 0.98 + cx * 0.02, y + t + depth])];
  return { top, side, facets, reflection };
}

export function floeField(input: FloeInput[]): FloeGeom[] {
  const items = [...input].sort((a, b) => b.weight - a.weight).slice(0, MAX_FLOES);
  const max = Math.max(1, ...items.map((f) => f.weight));
  return items.map((f, i) => {
    const slot = SLOTS[i];
    const s = slot.scale;
    const wf = Math.log10(1 + Math.max(0, f.weight)) / Math.log10(1 + max);
    const w = s * (BASE_W + EXTRA_W * wf);
    const t = thickness(f.ratio, s);
    const label = { x: slot.cx, y: slot.wy + depthOf(w) + 10 };
    const g: FloeGeom = {
      key: f.key,
      state: f.state,
      cx: slot.cx,
      wy: slot.wy,
      scale: s,
      top: [],
      side: [],
      facets: [],
      reflection: [],
      crack: null,
      shards: [],
      ripples: [],
      dashed: null,
      label,
    };
    if (f.state === "open-water") {
      g.ripples = [0.35, 0.65, 1].map((k) => ({ rx: (w / 2) * k, ry: (w / 2) * k * 0.2 }));
      return g;
    }
    if (f.state === "unpriced") {
      g.dashed = { rx: w / 2, ry: w * 0.12 };
      return g;
    }
    const broken = f.state === "cracking";
    const main = body(slot.cx - (broken ? w * 0.12 : 0), slot.wy, broken ? w * 0.62 : w, t, f.key);
    Object.assign(g, main);
    if (f.state === "thin" || broken) {
      // A crack from the back edge to the front edge, zig-zagging.
      const yTop = slot.wy - t;
      const x0 = slot.cx - (broken ? w * 0.12 : 0) + (noise(f.key, 40) - 0.5) * w * 0.2;
      const steps = 5;
      const crack: Pt[] = [];
      for (let k = 0; k <= steps; k++) {
        const y = yTop - w * 0.12 + (k / steps) * w * 0.24;
        crack.push([x0 + (k % 2 ? 1 : -1) * w * 0.035 * (0.6 + noise(f.key, 50 + k)), y]);
      }
      g.crack = crack;
    }
    if (broken) {
      // Shards drifting away to the right.
      g.shards = [0, 1, 2].map((k) => {
        const sw = w * (0.2 - k * 0.04);
        const sx = slot.cx + w * (0.28 + k * 0.13);
        const sy = slot.wy + (k - 1) * 6 * s;
        const b = body(sx, sy, sw, Math.max(2, t * 0.5), `${f.key}:${k}`);
        return { top: b.top, side: b.side };
      });
    }
    return g;
  });
}

export const pts = (p: Pt[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
