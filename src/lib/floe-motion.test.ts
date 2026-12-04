import { describe, expect, it } from "vitest";
import {
  apart,
  assignSlots,
  breath,
  crackLine,
  DUR,
  entrance,
  floeTransition,
  CLIP_OVERLAP,
  halfClips,
  MEND_HANDOVER,
  needsHalves,
  ritual,
  switchInvite,
  switchLag,
  SWITCH_LAG,
  tremble,
  TREMBLE_SHARE,
  type FloeTransition,
} from "./floe-motion";
import { classifyIce } from "./ice";
import type { IceState } from "./types";

const FLOES: IceState[] = ["solid", "firm", "thin", "cracking"];

describe("floeTransition", () => {
  it("cracks exactly when the same coin's ice gets worse and is still a floe", () => {
    for (const [i, a] of FLOES.entries()) {
      for (const [j, b] of FLOES.entries()) {
        expect(floeTransition(a, b)).toBe(j > i ? "crack" : j < i ? "mend" : "hold");
      }
    }
  });

  it("follows the real thresholds: a 98% quote at $10k that keeps 62% at $100k cracks", () => {
    const at10k = classifyIce(0.98, true, true);
    const at100k = classifyIce(0.62, true, true);
    expect([at10k, at100k]).toEqual(["solid", "thin"]);
    expect(floeTransition(at10k, at100k)).toBe("crack");
    expect(floeTransition(at100k, at10k)).toBe("mend");
    // Two quotes in the same band only change thickness: no crack.
    expect(floeTransition(classifyIce(0.9, true, true), classifyIce(0.86, true, true))).toBe("hold");
  });

  it("sinks a floe that goes to open water, and raises it on the way back", () => {
    for (const s of FLOES) {
      expect(floeTransition(s, "open-water")).toBe("sink");
      expect(floeTransition("open-water", s)).toBe("rise");
    }
    // No route at all is open water too (hero.ts stores it so).
    expect(floeTransition("thin", classifyIce(0, false, true))).toBe("sink");
  });

  it("only crossfades for an unmeasured quote, a different coin, or an empty slot", () => {
    expect(floeTransition("solid", "unpriced")).toBe("swap");
    expect(floeTransition("unpriced", "thin")).toBe("swap");
    expect(floeTransition("solid", "thin", false)).toBe("swap");
    expect(floeTransition(null, "thin")).toBe("swap");
    expect(floeTransition("open-water", "open-water")).toBe("hold");
  });

  it("asks for split halves only on the floe that will crack (or be mended into)", () => {
    expect(needsHalves("solid", ["thin"])).toBe(true);
    expect(needsHalves("thin", ["solid"])).toBe(false);
    expect(needsHalves("thin", ["open-water"])).toBe(false); // it sinks whole
    expect(needsHalves("firm", ["firm"])).toBe(false);
  });
});

describe("assignSlots", () => {
  it("keeps each coin in one slot across sale sizes, in trending order", () => {
    const s = assignSlots([["A", "B", "C"], ["A", "B", "C"]], 8);
    expect(s).toEqual([["A", "A"], ["B", "B"], ["C", "C"]]);
  });

  it("matches coins by mint even when the second list is in another order", () => {
    const s = assignSlots([["A", "B", "C"], ["C", "A", "B"]], 8);
    expect(s).toEqual([["A", "A"], ["B", "B"], ["C", "C"]]);
  });

  it("puts a coin only one size has into a free slot, never on top of another coin", () => {
    const s = assignSlots([["A", "B", "C"], ["A", "D", "C"]], 8);
    expect(s).toEqual([["A", "A"], ["B", "D"], ["C", "C"]]);
    const t = assignSlots([["A", "B"], ["A", "B", "E"]], 8);
    expect(t).toEqual([["A", "A"], ["B", "B"], [null, "E"]]);
    expect(assignSlots([["A", "B", "C"]], 2)).toEqual([["A"], ["B"]]);
  });
});

describe("breath and tremble", () => {
  it("rocks more as the ice thins; open water and unmeasured coins do not breathe", () => {
    const amps = FLOES.map((s) => breath(s, 0)!.amp);
    const rocks = FLOES.map((s) => Math.abs(breath(s, 0)!.rock));
    expect([...amps].sort((a, b) => a - b)).toEqual(amps);
    expect([...rocks].sort((a, b) => a - b)).toEqual(rocks);
    // Solid moves least, but visibly: at least one unit even on the back row (0.6x), never sub-pixel shimmer.
    expect(amps[0] * 0.6).toBeGreaterThanOrEqual(1);
    expect(Math.abs(breath("solid", 0)!.rock)).toBe(0);
    expect(breath("open-water", 0)).toBeNull();
    expect(breath("unpriced", 0)).toBeNull();
  });

  it("never moves the field in step: every slot has its own period and phase", () => {
    for (const s of FLOES) {
      const b = Array.from({ length: 8 }, (_, i) => breath(s, i)!);
      expect(new Set(b.map((x) => x.period)).size).toBe(8);
      expect(new Set(b.map((x) => x.phase)).size).toBe(8);
      for (const x of b) {
        expect(x.phase).toBeLessThanOrEqual(0);
        expect(-x.phase).toBeLessThan(x.period);
      }
    }
  });

  it("trembles only when cracking, briefly and rarely", () => {
    for (const s of ["solid", "firm", "thin", "open-water", "unpriced"] as IceState[]) expect(tremble(s, 0)).toBeNull();
    for (let i = 0; i < 8; i++) {
      const t = tremble("cracking", i)!;
      const shake = t.period * TREMBLE_SHARE;
      expect(shake).toBeGreaterThan(300);
      expect(shake).toBeLessThan(600);
      expect(t.period - shake).toBeGreaterThan(6000);
    }
  });

  it("surfaces floes in trending order on the motion scale, labels after their floe", () => {
    const e = Array.from({ length: 8 }, (_, i) => entrance(i));
    for (let i = 1; i < 8; i++) expect(e[i].delay - e[i - 1].delay).toBe(DUR.instant);
    for (const x of e) {
      expect(x.duration).toBe(DUR.story);
      expect(x.labelDelay).toBeGreaterThan(x.delay);
    }
    expect(e[7].delay + e[7].duration).toBeLessThan(2000);
  });
});

describe("crack geometry", () => {
  const rnd = (() => {
    let x = 0.3;
    return () => (x = (x * 9301 + 0.49297) % 1);
  })();
  const line = crackLine(320, 300, 360, 80, rnd);

  it("runs from the top of the floe to the foot of its wall, near the middle", () => {
    expect(line[0][1]).toBe(300);
    expect(line[line.length - 1][1]).toBe(360);
    for (let i = 1; i < line.length; i++) expect(line[i][1]).toBeGreaterThan(line[i - 1][1]);
    for (const [x] of line) expect(Math.abs(x - 320)).toBeLessThanOrEqual(0.14 * 80 + 1e-9);
  });

  it("cuts the floe into two halves that follow the crack, overlapping a little so no seam shows", () => {
    const { left, right } = halfClips(line, 320, 80);
    expect(left.slice(1, -1)).toEqual(line.map(([x, y]) => [x + CLIP_OVERLAP, y]));
    expect(right.slice(1, -1)).toEqual(line.map(([x, y]) => [x - CLIP_OVERLAP, y]));
    expect(CLIP_OVERLAP).toBeLessThanOrEqual(1);
    expect(Math.max(left[0][0], left[left.length - 1][0])).toBeLessThan(Math.min(...line.map((p) => p[0])));
    expect(Math.min(right[0][0], right[right.length - 1][0])).toBeGreaterThan(Math.max(...line.map((p) => p[0])));
  });
});

describe("ritual", () => {
  const kinds: FloeTransition[] = ["hold", "crack", "mend", "sink", "rise", "swap"];
  const last = (k: { keyframes: Array<{ opacity?: number; transform?: string }> }) => k.keyframes[k.keyframes.length - 1];

  it("lands every incoming floe on the drawn final state and fades the outgoing one away", () => {
    for (const kind of kinds) {
      const steps = ritual(kind, 1);
      // Every incoming part of the floe lands on rest; the split halves are helpers and end hidden behind it.
      for (const s of steps.filter((x) => x.layer === "in" && !x.part.startsWith("half"))) {
        const end = last(s);
        if (end.opacity !== undefined) expect(end.opacity).toBe(1);
        if (end.transform !== undefined) expect(end.transform).toBe("none");
      }
      const outWhole = steps.filter((x) => x.layer === "out" && x.part === "whole");
      expect(outWhole.length).toBe(1);
      expect(last(outWhole[0]).opacity).toBe(0);
    }
  });

  it("splits a cracking floe into two halves drifting opposite ways, and mends along the same path", () => {
    const crack = ritual("crack", 1);
    const mend = ritual("mend", 1);
    const moveOf = (steps: ReturnType<typeof ritual>, part: string) =>
      steps.find((s) => s.part === part && s.keyframes.some((f) => f.transform !== undefined))!;
    for (const side of ["l", "r"] as const) {
      const out = moveOf(crack, `half-${side}`);
      const back = moveOf(mend, `half-${side}`);
      expect(out.layer).toBe("out");
      expect(back.layer).toBe("in");
      expect(last(out).transform).toBe(apart(side, 1));
      expect(back.keyframes[0].transform).toBe(apart(side, 1));
      expect(back.keyframes.map((f) => f.transform)).toEqual([...out.keyframes.map((f) => f.transform)].reverse());
    }
    // The thinner floe settles in only once the halves have split and begun to fade, and the halves are gone
    // before it has finished: no ghost of the old floe behind the new one.
    const settle = crack.find((s) => s.layer === "in" && s.part === "whole")!;
    const fadeOut = crack.find((s) => s.part === "half-l" && s.keyframes.some((f) => f.opacity === 0 && f.offset))!;
    const gone = fadeOut.keyframes.find((f) => f.opacity === 0 && f.offset)!.offset! * fadeOut.duration;
    const fading = fadeOut.keyframes.find((f) => f.opacity === 1 && f.offset)!.offset! * fadeOut.duration;
    expect(settle.delay).toBeGreaterThanOrEqual(fading);
    expect(gone).toBeLessThanOrEqual(DUR.slow);
    expect(gone).toBeLessThan(settle.delay + settle.duration);
    expect(apart("l", 1)).toMatch(/translate\(-12\.00px.*rotate\(-6deg\)/);
    expect(apart("r", 1)).toMatch(/translate\(12\.00px.*rotate\(6deg\)/);
    // Only cracks and mends touch the halves.
    for (const kind of ["hold", "sink", "rise", "swap"] as FloeTransition[]) {
      expect(ritual(kind, 1).some((s) => s.part.startsWith("half"))).toBe(false);
    }
  });

  it("lets a new cracking floe's pieces drift out of the split, and only then", () => {
    const drift = ritual("crack", 1, true).filter((s) => s.part === "drift");
    expect(drift).toHaveLength(1);
    expect(drift[0].layer).toBe("in");
    expect(drift[0].keyframes[0].transform).toBe("translateX(var(--from))");
    expect(last(drift[0]).transform).toBe("none");
    expect(ritual("crack", 1).some((s) => s.part === "drift")).toBe(false);
    for (const kind of ["hold", "mend", "sink", "rise", "swap"] as FloeTransition[]) {
      expect(ritual(kind, 1, true).some((s) => s.part === "drift")).toBe(false);
    }
  });

  it("never dips the field when mending, and hands the halves over to the whole floe at one moment", () => {
    const half = ritual("mend", 1).find((s) => s.part === "half-l" && s.keyframes.some((f) => f.opacity !== undefined))!;
    const full = half.keyframes.find((f) => f.opacity === 1)!;
    expect(full.offset! * half.duration).toBeLessThanOrEqual(DUR.instant);
    const whole = ritual("mend", 1).find((s) => s.layer === "in" && s.part === "whole")!;
    const on = whole.keyframes.find((f) => f.opacity === 1)!.offset!;
    const off = half.keyframes.find((f, i) => i > 0 && f.opacity === 0)!.offset!;
    expect(on).toBe(off);
    expect(on).toBe(MEND_HANDOVER + 0.01);
    expect(last(half).opacity).toBe(0);
    const out = ritual("mend", 1).find((s) => s.layer === "out" && s.part === "whole")!;
    expect(out.duration).toBe(DUR.quick);
  });

  it("runs the switch as a wave in trending order, capped so the last floe is not late", () => {
    const lags = Array.from({ length: 8 }, (_, i) => switchLag(i));
    expect(lags[0]).toBe(0);
    for (let i = 1; i < 8; i++) expect(lags[i]).toBeGreaterThan(lags[i - 1]);
    expect(Math.max(...lags)).toBeLessThanOrEqual(SWITCH_LAG.max);
    expect(switchLag(20)).toBe(SWITCH_LAG.max);
  });

  it("sinks downward and rises from the same depth, scaled by the row", () => {
    const sink = ritual("sink", 0.6).find((s) => s.layer === "out" && s.part === "whole")!;
    const rise = ritual("rise", 0.6).find((s) => s.layer === "in" && s.part === "whole")!;
    expect(last(sink).transform).toBe("translateY(6.00px)");
    expect(rise.keyframes[0].transform).toBe("translateY(6.00px)");
  });

  it("stays on the motion scale and finishes within one story beat plus a pause", () => {
    const scale = Object.values(DUR) as number[];
    for (const kind of kinds) {
      for (const s of [...ritual(kind, 1), ...ritual(kind, 1, true)]) {
        expect(scale).toContain(s.duration);
        expect(s.delay + s.duration).toBeLessThanOrEqual(DUR.story + DUR.slow);
      }
    }
  });
});

describe("switchInvite", () => {
  it("counts only what the switch will really play", () => {
    const k: FloeTransition[] = ["crack", "crack", "crack", "crack", "crack", "crack", "sink", "hold"];
    expect(switchInvite(k, "$100k", true)).toBe("Switch to $100k and watch 6 floes crack and 1 sink.");
    expect(switchInvite(["mend", "rise", "hold"], "$10k", false)).toBe("Switch to $10k and watch 1 floe mend and 1 rise.");
    expect(switchInvite(["crack", "sink", "mend"], "$100k", true)).toBe("Switch to $100k and watch 1 floe crack, 1 sink and 1 mend.");
  });

  it("promises nothing when nothing cracks, sinks, mends or rises", () => {
    expect(switchInvite(["hold", "swap"], "$100k", true)).toBe("Switch to $100k: the same coins at a bigger sale.");
    expect(switchInvite([], "$10k", false)).toBe("Switch to $10k: the same coins at a smaller sale.");
  });
});
