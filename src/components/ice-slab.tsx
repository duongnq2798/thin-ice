import type { IceState } from "@/lib/types";

const STATE_COLOR: Record<IceState, string> = {
  solid: "var(--color-solid)",
  firm: "var(--color-firm)",
  thin: "var(--color-thin)",
  cracking: "var(--color-cracking)",
  "open-water": "var(--color-water)",
  unpriced: "var(--color-line-strong)",
};

/** Slab thickness in viewBox units, derived from the exit ratio (data, not decoration). */
function thickness(state: IceState, ratio: number | null): number {
  const r = Math.max(0, Math.min(1, ratio ?? 0));
  switch (state) {
    case "solid":
      return 30;
    case "firm":
      return 20 + r * 6;
    case "thin":
      return 9 + r * 8;
    case "cracking":
      return 6 + r * 6;
    default:
      return 0;
  }
}

function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** One plate: a top face (light) above a body (ice tint), outlined in the state colour. */
function Plate({ a, b, top, bottom, edge }: { a: number; b: number; top: number; bottom: number; edge: string }) {
  const face = Math.min(5, (bottom - top) * 0.3);
  const body = `M ${a} ${top} L ${b} ${top} L ${b - 4} ${bottom} L ${a + 4} ${bottom} Z`;
  return (
    <g>
      <path d={body} fill="var(--color-ice)" />
      <path d={`M ${a} ${top} L ${b} ${top} L ${b - 1.2} ${top + face} L ${a + 1.2} ${top + face} Z`} fill="var(--color-ice-top)" />
      <path d={body} fill="none" stroke={edge} strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </g>
  );
}

/**
 * The ice sheet under one holding. viewBox 240×64; waterline y=46.
 * Thickness = exit ratio (how much of the screen value a seller keeps).
 * Width = position size (log-scaled against the largest position in the wallet), when `widthFrac` is given.
 */
export function IceSlab({
  state,
  ratio,
  seed,
  widthFrac = 1,
  className = "",
}: {
  state: IceState;
  ratio: number | null;
  seed: string;
  widthFrac?: number;
  className?: string;
}) {
  const rnd = seeded(seed);
  const t = thickness(state, ratio);
  const water = 46;
  const top = water - t * 0.7;
  const bottom = water + t * 0.3;
  const edge = STATE_COLOR[state];
  const x0 = 6;
  const x1 = 6 + 228 * Math.max(0.3, Math.min(1, widthFrac));

  let body: React.ReactNode = null;

  if (state === "solid" || state === "firm" || state === "thin") {
    const n = state === "thin" ? 3 : state === "firm" ? 1 : 0;
    const cracks: React.ReactNode[] = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + 20 + rnd() * (x1 - x0 - 40);
      const dx = (rnd() - 0.5) * 16;
      cracks.push(
        <path
          key={i}
          d={`M ${x} ${top} L ${x + dx * 0.4} ${top + t * 0.5} L ${x + dx} ${bottom}`}
          stroke={edge}
          strokeWidth={state === "firm" ? 1 : 1.75}
          fill="none"
          opacity={state === "firm" ? 0.55 : 1}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }
    body = (
      <g>
        <Plate a={x0} b={x1} top={top} bottom={bottom} edge={edge} />
        {cracks}
      </g>
    );
  } else if (state === "cracking") {
    // Broken plates drifting apart: the gaps widen as the ratio falls.
    const gap = 6 + (1 - Math.max(0, Math.min(1, ratio ?? 0))) * 12;
    const span = x1 - x0;
    const cuts = [x0, x0 + span * (0.28 + rnd() * 0.1), x0 + span * (0.6 + rnd() * 0.1), x1];
    body = (
      <g>
        {cuts.slice(0, -1).map((c0, i) => {
          const c1 = cuts[i + 1];
          const a = c0 + (i === 0 ? 0 : gap / 2);
          const b = c1 - (i === cuts.length - 2 ? 0 : gap / 2);
          const tilt = (rnd() - 0.5) * 7;
          const sink = rnd() * 3;
          return (
            <g key={i} transform={`translate(0 ${sink}) rotate(${tilt} ${(a + b) / 2} ${water})`}>
              <Plate a={a} b={b} top={top} bottom={bottom} edge={edge} />
            </g>
          );
        })}
      </g>
    );
  } else if (state === "unpriced") {
    body = (
      <path
        d={`M ${x0} ${water - 14} L ${x1} ${water - 14} L ${x1 - 4} ${water + 5} L ${x0 + 4} ${water + 5} Z`}
        fill="none"
        stroke={edge}
        strokeWidth="1.5"
        strokeDasharray="5 5"
        vectorEffect="non-scaling-stroke"
      />
    );
  }

  return (
    <svg viewBox="0 0 240 64" preserveAspectRatio="none" className={className} aria-hidden="true">
      <rect x="0" y={water} width="240" height={64 - water} fill="var(--color-sunk)" />
      <g
        className={state === "open-water" ? "ripple" : undefined}
        stroke="var(--color-line-strong)"
        strokeWidth="1.25"
        fill="none"
        opacity={state === "open-water" ? 0.9 : 0.4}
      >
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={`M ${-12 + i * 7} ${water + 5 + i * 4.5} q 15 -4 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0`}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {body}
      <line x1="0" y1={water} x2="240" y2={water} stroke="var(--color-line-strong)" strokeWidth="1" opacity="0.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export { STATE_COLOR };
