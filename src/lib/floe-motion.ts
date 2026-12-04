import type { IceState } from "./types";

/**
 * Motion for the home page's live ice field. Pure: every value here is derived from a floe's ice state (itself
 * computed from a live Jupiter quote) and its place in CoinGecko's trending order. Nothing is a number the field
 * did not already show; motion only says what state a floe is in, or that it changed.
 *  - afloat   : a slow breath; the thinner the ice, the more it rocks
 *  - cracking : the same breath, plus a brief tremble every few seconds
 *  - worse    : the floe splits along a crack, the pieces drift apart, the thinner floe settles in its place
 *  - gone     : the floe sinks and fades; only the rings stay
 *  - better   : the exact reverse (pieces drift back together, or the floe rises)
 */

/** The motion scale, in ms. Mirrors --dur-* in globals.css. */
export const DUR = { instant: 90, quick: 160, base: 240, slow: 420, story: 720 } as const;
export const EASE = {
  outExpo: "cubic-bezier(0.16, 1, 0.3, 1)",
  inOutSine: "cubic-bezier(0.37, 0, 0.63, 1)",
} as const;

/** States drawn as a floe, best first. Open water and "not measured" have no floe to crack. */
const FLOE_RANK: Partial<Record<IceState, number>> = { solid: 0, firm: 1, thin: 2, cracking: 3 };

/** A slot's state in one view; null when no coin sits in that slot for that view. */
export type SlotState = IceState | null;

export type FloeTransition = "hold" | "crack" | "mend" | "sink" | "rise" | "swap";

/**
 * What happens to one floe when the sale size changes. "crack" exactly when the same coin's ice gets worse and it is
 * still a floe; "sink" when it goes to open water; "mend" and "rise" are their reverses. Anything else crossfades.
 */
export function floeTransition(from: SlotState, to: SlotState, sameCoin = true): FloeTransition {
  if (!sameCoin || from === null || to === null) return "swap";
  const a = FLOE_RANK[from];
  const b = FLOE_RANK[to];
  if (a !== undefined && b !== undefined) return b > a ? "crack" : b < a ? "mend" : "hold";
  if (a !== undefined && to === "open-water") return "sink";
  if (from === "open-water" && b !== undefined) return "rise";
  return from === to ? "hold" : "swap";
}

/** A view's floe needs split halves when switching away from it cracks it, or switching to it mends it. */
export function needsHalves(own: SlotState, others: SlotState[]): boolean {
  return others.some((o) => floeTransition(own, o) === "crack");
}

/**
 * Slots for the field: one per coin, in view 0's trending order. If a later view was quoted from a different trending
 * list (each size is cached on its own), its coins reuse their slot when they have one, else fill a free slot.
 * Returns slots[slot][view] = mint, or null when that view has no coin there.
 */
export function assignSlots(views: ReadonlyArray<ReadonlyArray<string>>, capacity: number): Array<Array<string | null>> {
  const slots: Array<Array<string | null>> = [];
  views.forEach((mints, v) => {
    const rest: string[] = [];
    for (const m of mints.slice(0, capacity)) {
      const at = slots.findIndex((s) => s.includes(m) && s[v] === null);
      if (at >= 0) slots[at][v] = m;
      else rest.push(m);
    }
    for (const m of rest) {
      const free = slots.findIndex((s) => s[v] === null);
      if (free >= 0) slots[free][v] = m;
      else if (slots.length < capacity) slots.push(views.map((_, j) => (j === v ? m : null)));
    }
  });
  return slots;
}

const frac = (x: number) => x - Math.floor(x);

export interface Breath {
  /** Peak lift in px at the front row (scaled by row depth by the caller). */
  amp: number;
  /** Peak rock in degrees, signed. */
  rock: number;
  period: number;
  /** Negative start offset in ms, so no two floes start the cycle together. */
  phase: number;
}

/** Lift in viewBox units at the front row. Solid is the floor: at the back row (0.6×) it still moves a full unit. */
const BREATH: Partial<Record<IceState, { amp: number; rock: number; period: number }>> = {
  solid: { amp: 2, rock: 0, period: 7200 },
  firm: { amp: 2.6, rock: 0.4, period: 6400 },
  thin: { amp: 3.6, rock: 1, period: 5600 },
  cracking: { amp: 4.2, rock: 1.4, period: 5000 },
};

/** The slow breath of a floe afloat: solid barely moves, thin rocks more. Open water and unmeasured have none. */
export function breath(state: IceState, slot: number): Breath | null {
  const b = BREATH[state];
  if (!b) return null;
  // Golden-ratio steps: every slot gets its own period and phase, so the field never moves in step.
  const period = Math.round(b.period * (0.9 + 0.2 * frac(slot * 0.618034)));
  const phase = -Math.round(period * frac(slot * 0.381966 + 0.21));
  return { amp: b.amp, rock: slot % 2 === 0 ? b.rock : -b.rock, period, phase };
}

/** Share of a tremble cycle spent shaking (the keyframes in globals.css shake between 92% and 98%). */
export const TREMBLE_SHARE = 0.06;

/** A cracking floe trembles briefly, rarely. */
export function tremble(state: IceState, slot: number): { period: number; phase: number } | null {
  if (state !== "cracking") return null;
  const period = 6800 + Math.round(1600 * frac(slot * 0.618034 + 0.5));
  return { period, phase: -Math.round(period * frac(slot * 0.381966 + 0.55)) };
}

/** First view: floes surface in trending order, front-most first; labels follow once each floe is up. */
export function entrance(slot: number): { delay: number; duration: number; labelDelay: number; driftDelay: number } {
  const delay = 120 + slot * DUR.instant;
  return { delay, duration: DUR.story, labelDelay: delay + DUR.base, driftDelay: delay + DUR.base + 60 };
}

export type Pt = [number, number];

/** A jagged crack from the top of a floe to the foot of its side wall, kept near the middle. */
export function crackLine(cx: number, top: number, bottom: number, rx: number, rnd: () => number): Pt[] {
  const n = 5;
  return Array.from({ length: n }, (_, i) => {
    const y = top + ((bottom - top) * i) / (n - 1);
    const x = cx + (i === 0 ? -0.06 : (rnd() - 0.5) * 0.28) * rx;
    return [x, y] as Pt;
  });
}

/** How far each half reaches past the crack, so the two overlap and anti-aliasing leaves no light seam between them. */
export const CLIP_OVERLAP = 0.75;

/** The two halves either side of a crack, as clip polygons that each reach CLIP_OVERLAP past it. */
export function halfClips(line: Pt[], cx: number, rx: number): { left: Pt[]; right: Pt[] } {
  const top = line[0][1];
  const bottom = line[line.length - 1][1];
  const far = rx * 2;
  const shift = (dx: number) => line.map(([x, y]) => [x + dx, y] as Pt);
  return {
    left: [[cx - far, top], ...shift(CLIP_OVERLAP), [cx - far, bottom]],
    right: [[cx + far, top], ...shift(-CLIP_OVERLAP), [cx + far, bottom]],
  };
}

export interface Frame {
  opacity?: number;
  transform?: string;
  offset?: number;
}

export interface RitualStep {
  layer: "out" | "in";
  /** "drift" = every .drift piece of a cracking floe; its keyframes use that piece's own var(--from). */
  part: "whole" | "half-l" | "half-r" | "label" | "drift";
  keyframes: Frame[];
  duration: number;
  delay: number;
  easing: string;
}

const REST: Frame = { opacity: 1, transform: "none" };

/** Where each half of a cracked floe ends up: apart, tipped away from the crack. k = the row's depth scale. */
export function apart(side: "l" | "r", k: number): string {
  const s = side === "l" ? -1 : 1;
  return `translate(${(s * 12 * k).toFixed(2)}px, ${(3 * k).toFixed(2)}px) rotate(${s * 6}deg)`;
}

/** Share of the mend at which the whole floe replaces its halves: out-expo has them about 97% closed by then. */
export const MEND_HANDOVER = 0.55;

/**
 * The two halves of a floe: out = split and drift apart, then fade; in = the same path backwards, ending exactly on
 * the drawn floe. Movement and opacity are separate steps so the drift reads before the fade.
 */
function halves(layer: "out" | "in", k: number): RitualStep[] {
  return (["l", "r"] as const).flatMap((side): RitualStep[] => {
    const part = `half-${side}` as const;
    const away = apart(side, k);
    const move: Frame[] = layer === "out" ? [{ transform: "none" }, { transform: away }] : [{ transform: away }, { transform: "none" }];
    // Out: gone by 0.55 (about 400 ms), as the thinner floe comes in. In: opaque within about 90 ms, so the field never
    // dips to half opacity while the old layer fades, and gone at 0.55 when the whole floe takes over (MEND_HANDOVER),
    // so no crack line stays on a mended floe.
    const show: Frame[] =
      layer === "out"
        ? [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.55 }, { opacity: 0 }]
        : [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: MEND_HANDOVER }, { opacity: 0, offset: MEND_HANDOVER + 0.01 }, { opacity: 0 }];
    return [
      { layer, part, keyframes: move, duration: DUR.story, delay: 0, easing: EASE.outExpo },
      { layer, part, keyframes: show, duration: DUR.story, delay: 0, easing: "linear" },
    ];
  });
}

const fade = (layer: "out" | "in", duration: number, delay = 0): RitualStep => ({
  layer,
  part: "whole",
  keyframes: layer === "out" ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }],
  duration,
  delay,
  easing: EASE.inOutSine,
});

const labels: RitualStep[] = [
  { layer: "out", part: "label", keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: DUR.quick, delay: 0, easing: EASE.inOutSine },
  { layer: "in", part: "label", keyframes: [{ opacity: 0 }, { opacity: 1 }], duration: DUR.slow, delay: DUR.base, easing: EASE.outExpo },
];

/** On a switch the floes change one after another in trending order, a wave through the field, never in step. */
export const SWITCH_LAG = { step: 60, max: 420 } as const;
export const switchLag = (slot: number) => Math.min(slot * SWITCH_LAG.step, SWITCH_LAG.max);

/**
 * The switch ritual for one floe, as Web Animations steps (the caller adds switchLag(slot) to every delay). Every "in"
 * step ends at rest (opacity 1, no transform): the animation lands on the floe the server drew for that sale size.
 * k = the row's depth scale. toCracking: the new floe is the cracking one, so its pieces drift out of the split.
 */
export function ritual(kind: FloeTransition, k: number, toCracking = false): RitualStep[] {
  const sinkTo = `translateY(${(10 * k).toFixed(2)}px)`;
  switch (kind) {
    case "crack":
      return [
        // The whole floe hands over to its two halves at once; they split and drift apart.
        { layer: "out", part: "whole", keyframes: [{ opacity: 0 }, { opacity: 0 }], duration: DUR.story, delay: 0, easing: "linear" },
        ...halves("out", k),
        // As the halves fade, the thinner floe settles where it was; a cracking one's pieces keep drifting apart.
        { layer: "in", part: "whole", keyframes: [{ opacity: 0, transform: `translateY(${(-2 * k).toFixed(2)}px)` }, REST], duration: DUR.slow, delay: DUR.base, easing: EASE.outExpo },
        ...(toCracking
          ? [{ layer: "in", part: "drift", keyframes: [{ transform: "translateX(var(--from))" }, { transform: "none" }], duration: DUR.story, delay: DUR.base, easing: EASE.outExpo } satisfies RitualStep]
          : []),
        ...labels,
      ];
    case "mend":
      return [
        fade("out", DUR.quick),
        ...halves("in", k),
        // The whole floe takes over once out-expo has the halves almost closed.
        { layer: "in", part: "whole", keyframes: [{ opacity: 0 }, { opacity: 0, offset: MEND_HANDOVER }, { opacity: 1, offset: MEND_HANDOVER + 0.01 }, { opacity: 1 }], duration: DUR.story, delay: 0, easing: "linear" },
        ...labels,
      ];
    case "sink":
      return [
        { layer: "out", part: "whole", keyframes: [REST, { opacity: 0, transform: sinkTo }], duration: DUR.story, delay: 0, easing: EASE.inOutSine },
        fade("in", DUR.slow, DUR.slow),
        ...labels,
      ];
    case "rise":
      return [
        fade("out", DUR.base),
        { layer: "in", part: "whole", keyframes: [{ opacity: 0, transform: sinkTo }, REST], duration: DUR.story, delay: DUR.instant, easing: EASE.outExpo },
        ...labels,
      ];
    default:
      // Same state (only the thickness and the number change) or a different coin: one crossfade.
      return [fade("out", DUR.base), fade("in", DUR.base), ...labels];
  }
}

const VERB: Partial<Record<FloeTransition, string>> = { crack: "crack", sink: "sink", mend: "mend", rise: "rise" };

/**
 * The line that invites the switch, counted from the real transitions it will play: "Switch to $100k and watch 6 floes
 * crack and 1 sink." Only cracks, sinks, mends and rises are counted; with none, it says what the switch shows.
 */
export function switchInvite(kinds: FloeTransition[], to: string, bigger: boolean): string {
  const parts = (["crack", "sink", "mend", "rise"] as const)
    .map((k) => ({ n: kinds.filter((x) => x === k).length, verb: VERB[k] }))
    .filter((p) => p.n > 0)
    .map((p, i) => (i === 0 ? `${p.n} ${p.n === 1 ? "floe" : "floes"} ${p.verb}` : `${p.n} ${p.verb}`));
  if (parts.length === 0) return `Switch to ${to}: the same coins at a ${bigger ? "bigger" : "smaller"} sale.`;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `Switch to ${to} and watch ${list}.`;
}
