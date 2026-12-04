import { ICE_COPY, ICE_THRESHOLDS } from "@/lib/ice";
import type { IceState } from "@/lib/types";
import { STATE_COLOR } from "./ice-slab";

const p = (x: number) => `${Math.round(x * 100)}%`;

/** Share of the screen value one sale keeps, per state. Same thresholds as the full legend and every slab. */
const CHIPS: Array<{ state: IceState; range: string }> = [
  { state: "solid", range: `≥${p(ICE_THRESHOLDS.solid)}` },
  { state: "firm", range: `${p(ICE_THRESHOLDS.firm).slice(0, -1)}–${p(ICE_THRESHOLDS.solid)}` },
  { state: "thin", range: `${p(ICE_THRESHOLDS.thin).slice(0, -1)}–${p(ICE_THRESHOLDS.firm)}` },
  { state: "cracking", range: `${p(ICE_THRESHOLDS.cracking).slice(0, -1)}–${p(ICE_THRESHOLDS.thin)}` },
  { state: "open-water", range: `<${p(ICE_THRESHOLDS.cracking)}` },
];

/**
 * The compact legend under the address box: five states, name and range only. The full five-card legend, with a
 * sentence each, stays further down the page (#legend); this row only keeps the key in sight on a phone.
 */
export function LegendChips({ className = "" }: { className?: string }) {
  return (
    <ul
      aria-label="Ice states, by the share of the screen value one sale keeps"
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-caption ${className}`}
    >
      {CHIPS.map(({ state, range }) => (
        <li key={state} className="inline-flex items-baseline gap-1 whitespace-nowrap">
          <span aria-hidden="true" style={{ color: STATE_COLOR[state] }}>
            {ICE_COPY[state].glyph}
          </span>
          <span className="text-ink">{ICE_COPY[state].label}</span>
          <span className="ledger text-muted">{range}</span>
        </li>
      ))}
      <li>
        <a href="#legend" className="whitespace-nowrap text-muted underline underline-offset-2 hover:text-ink">
          What these mean ↓
        </a>
      </li>
    </ul>
  );
}
